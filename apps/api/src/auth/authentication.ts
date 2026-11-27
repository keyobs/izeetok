import { createHash, randomBytes } from 'node:crypto';
import type { Prisma } from '@izeetok/database';
import { EmailAlreadyExistsError, toUserDto, userSelect } from '../users/userRepository.js';
import type { UserDto } from '../users/userRepository.js';
import { hashPassword, verifyPassword } from './password.js';
import { ACCESS_LIFETIME_MS, REFRESH_LIFETIME_MS, SESSION_LIFETIME_MS } from './sessionPolicy.js';

export interface Registration { email: string; password: string; name?: string | null }
export interface Credentials { email: string; password: string }
export interface SessionTokens {
  accessToken: string;
  refreshToken: string;
  accessExpiresAt: Date;
  refreshExpiresAt: Date;
  sessionExpiresAt: Date;
}
export interface AuthenticationResult { user: UserDto; tokens: SessionTokens }
export interface Authentication {
  register(input: Registration): Promise<AuthenticationResult>;
  login(input: Credentials): Promise<AuthenticationResult | null>;
  refresh(token: string): Promise<SessionTokens | null>;
  logout(accessToken?: string, refreshToken?: string): Promise<void>;
}

type Store = Pick<Prisma.TransactionClient, 'user' | 'authSession' | 'refreshToken'>;
type Transact = <T>(work: (store: Store) => Promise<T>) => Promise<T>;
const digest = (token: string) => createHash('sha256').update(token).digest('hex');
const emailKey = (email: string) => email.trim().toLowerCase();
const issueTokens = (now: Date, expiresAt: Date): SessionTokens => ({
  accessToken: randomBytes(32).toString('base64url'),
  refreshToken: randomBytes(32).toString('base64url'),
  accessExpiresAt: new Date(Math.min(now.getTime() + ACCESS_LIFETIME_MS, expiresAt.getTime())),
  refreshExpiresAt: new Date(Math.min(now.getTime() + REFRESH_LIFETIME_MS, expiresAt.getTime())),
  sessionExpiresAt: expiresAt,
});
const sessionData = (tokens: SessionTokens, expiresAt: Date) => ({
  accessTokenHash: digest(tokens.accessToken), accessTokenExpiresAt: tokens.accessExpiresAt, expiresAt,
  refreshTokens: { create: { tokenHash: digest(tokens.refreshToken), expiresAt: tokens.refreshExpiresAt } },
});

export const createAuthentication = (database: Store, transact: Transact): Authentication => ({
  async register(input) {
    const passwordHash = await hashPassword(input.password);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + SESSION_LIFETIME_MS);
    const tokens = issueTokens(now, expiresAt);
    try {
      // Nested creation is atomic: no user without their credential and initial session.
      const user = await database.user.create({
        data: {
          email: emailKey(input.email), name: input.name?.trim() ?? null, isAdmin: false,
          passwordCredential: { create: { passwordHash } },
          sessions: { create: sessionData(tokens, expiresAt) },
        },
        select: userSelect,
      });
      return { user: toUserDto(user), tokens };
    } catch (error) {
      if (error instanceof Error && 'code' in error && error.code === 'P2002') throw new EmailAlreadyExistsError();
      throw error;
    }
  },
  async login(input) {
    const user = await database.user.findFirst({
      where: { email: { equals: emailKey(input.email), mode: 'insensitive' } },
      select: { ...userSelect, passwordCredential: { select: { passwordHash: true } } },
    });
    const valid = await verifyPassword(input.password, user?.passwordCredential?.passwordHash ?? '');
    if (!valid || !user) return null;
    const now = new Date();
    const expiresAt = new Date(now.getTime() + SESSION_LIFETIME_MS);
    const tokens = issueTokens(now, expiresAt);
    await database.authSession.create({ data: { userId: user.id, ...sessionData(tokens, expiresAt) } });
    return { user: toUserDto(user), tokens };
  },
  async refresh(token) {
    return transact(async (tx) => {
      const now = new Date();
      const stored = await tx.refreshToken.findUnique({ where: { tokenHash: digest(token) }, include: { session: true } });
      if (!stored || stored.revokedAt || stored.session.revokedAt || stored.session.expiresAt <= now) return null;
      if (stored.usedAt) {
        await tx.authSession.update({ where: { id: stored.sessionId }, data: { revokedAt: now } });
        return null; // Commit revocation on reuse; throwing here would roll it back.
      }
      if (stored.expiresAt <= now) return null;
      const claimed = await tx.refreshToken.updateMany({
        where: { id: stored.id, usedAt: null, revokedAt: null, expiresAt: { gt: now } }, data: { usedAt: now },
      });
      if (claimed.count !== 1) {
        await tx.authSession.update({ where: { id: stored.sessionId }, data: { revokedAt: now } });
        return null;
      }
      const tokens = issueTokens(now, stored.session.expiresAt);
      const updated = await tx.authSession.updateMany({
        where: { id: stored.sessionId, revokedAt: null, expiresAt: { gt: now } },
        data: { accessTokenHash: digest(tokens.accessToken), accessTokenExpiresAt: tokens.accessExpiresAt },
      });
      if (updated.count !== 1) return null;
      await tx.refreshToken.create({ data: { sessionId: stored.sessionId, tokenHash: digest(tokens.refreshToken), expiresAt: tokens.refreshExpiresAt } });
      return tokens;
    });
  },
  async logout(accessToken, refreshToken) {
    if (!accessToken && !refreshToken) return;
    await database.authSession.updateMany({
      where: { revokedAt: null, OR: [
        ...(accessToken ? [{ accessTokenHash: digest(accessToken) }] : []),
        ...(refreshToken ? [{ refreshTokens: { some: { tokenHash: digest(refreshToken) } } }] : []),
      ] },
      data: { revokedAt: new Date() },
    });
  },
});
