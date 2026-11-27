import type { FastifyReply } from 'fastify';
import type { SessionTokens } from './authentication.js';

export const sessionMetadataHeaders = ['X-Access-Expires-At', 'X-Session-Expires-At', 'X-Server-Time'];
export const setSessionMetadata = (reply: FastifyReply, accessExpiresAt: string, sessionExpiresAt: string) => {
  reply.header('X-Access-Expires-At', accessExpiresAt);
  reply.header('X-Session-Expires-At', sessionExpiresAt);
  reply.header('X-Server-Time', new Date().toISOString());
};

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
      setSessionMetadata(reply, tokens.accessExpiresAt.toISOString(), tokens.sessionExpiresAt.toISOString());
    },
    clear(reply: FastifyReply) {
      reply.clearCookie(accessName, options);
      reply.clearCookie(refreshName, options);
    },
  };
};

export const validOpaqueToken = (value: string | undefined): value is string =>
  value !== undefined && /^[A-Za-z0-9_-]{43,128}$/.test(value);
