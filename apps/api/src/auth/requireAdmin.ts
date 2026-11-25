import { createHash } from 'node:crypto';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { SessionPrincipal, SessionRepository } from './sessionRepository.js';

declare module 'fastify' {
  interface FastifyRequest {
    principal: SessionPrincipal | null;
  }
}

export const requireAdmin = (sessions: SessionRepository, cookieName: string) =>
  async (request: FastifyRequest, reply: FastifyReply) => {
    const token = request.cookies[cookieName];
    if (!token || !/^[A-Za-z0-9_-]{43,128}$/.test(token)) {
      return reply.code(401).send({ error: 'Authentication required' });
    }
    const digest = createHash('sha256').update(token).digest('hex');
    const principal = await sessions.findPrincipal(digest, new Date());
    if (!principal) return reply.code(401).send({ error: 'Authentication required' });
    if (!principal.isAdmin) return reply.code(403).send({ error: 'Administrator access required' });
    request.principal = principal;
  };
