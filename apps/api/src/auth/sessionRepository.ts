import type { Database } from '@izeetok/database';

export interface SessionPrincipal {
  userId: string;
  isAdmin: boolean;
  accessExpiresAt: string;
  sessionExpiresAt: string;
}

export interface SessionRepository {
  findPrincipal(accessTokenHash: string, now: Date): Promise<SessionPrincipal | null>;
}

export const createSessionRepository = (database: Pick<Database, 'authSession'>): SessionRepository => ({
  async findPrincipal(accessTokenHash, now) {
    const session = await database.authSession.findFirst({
      where: {
        accessTokenHash,
        revokedAt: null,
        accessTokenExpiresAt: { gt: now },
        expiresAt: { gt: now },
      },
      // Read current privileges from the user, never from a cookie or JWT claim.
      select: { accessTokenExpiresAt: true, expiresAt: true, user: { select: { id: true, isAdmin: true } } },
    });
    return session ? {
      userId: session.user.id, isAdmin: session.user.isAdmin,
      accessExpiresAt: session.accessTokenExpiresAt.toISOString(), sessionExpiresAt: session.expiresAt.toISOString(),
    } : null;
  },
});
