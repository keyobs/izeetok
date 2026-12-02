import type { FastifyReply, FastifyRequest } from 'fastify';
import type { SessionRepository } from './sessionRepository.js';
import { requireSession } from './requireSession.js';

export const requireAdmin = (sessions: SessionRepository, cookieName: string) => {
  const authenticate = requireSession(sessions, cookieName);
  return async (request: FastifyRequest, reply: FastifyReply) => {
    await authenticate(request, reply);
    if (reply.sent) return reply;
    if (!request.principal?.isAdmin) return reply.code(403).send({ error: 'Administrator access required' });
  };
};
