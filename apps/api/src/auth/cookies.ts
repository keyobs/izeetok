import type { FastifyReply } from 'fastify';
import type { SessionTokens } from './authentication.js';

export const sessionCookies = (accessName: string) => {
  const secure = accessName.startsWith('__Host-');
  const refreshName = secure ? '__Host-refresh_token' : 'refresh_token';
  const options = { path: '/', httpOnly: true, secure, sameSite: 'lax' as const };
  return {
    accessName,
    refreshName,
    set(reply: FastifyReply, tokens: SessionTokens) {
      reply.setCookie(accessName, tokens.accessToken, { ...options, expires: tokens.accessExpiresAt });
      reply.setCookie(refreshName, tokens.refreshToken, { ...options, expires: tokens.refreshExpiresAt });
    },
    clear(reply: FastifyReply) {
      reply.clearCookie(accessName, options);
      reply.clearCookie(refreshName, options);
    },
  };
};

export const validOpaqueToken = (value: string | undefined): value is string =>
  value !== undefined && /^[A-Za-z0-9_-]{43,128}$/.test(value);
