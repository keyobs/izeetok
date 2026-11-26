import { createHash } from 'node:crypto';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { SessionPrincipal, SessionRepository } from './sessionRepository.js';
import { validOpaqueToken } from './cookies.js';

declare module 'fastify' {
  interface FastifyRequest {
    principal: SessionPrincipal | null;
  }
}

export const requireSession = (sessions: SessionRepository, cookieName: string) =>
  async (request: FastifyRequest, reply: FastifyReply) => {
    const token = request.cookies[cookieName];
    if (!validOpaqueToken(token)) {
      return reply.code(401).send({ error: 'Authentication required' });
    }
    const digest = createHash('sha256').update(token).digest('hex');
    const principal = await sessions.findPrincipal(digest, new Date());
    if (!principal) return reply.code(401).send({ error: 'Authentication required' });
    request.principal = principal;
  };
