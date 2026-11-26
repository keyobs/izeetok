import type { FastifyReply, FastifyRequest } from 'fastify';

export const disableResponseCaching = async (_request: FastifyRequest, reply: FastifyReply) => {
  reply.header('Cache-Control', 'no-store');
};

export const requireTrustedOrigin = (trustedOrigins: string[]) =>
  async (request: FastifyRequest, reply: FastifyReply) => {
    if (['POST', 'PATCH', 'DELETE'].includes(request.method)) {
      const origin = request.headers.origin;
      if (!origin || !trustedOrigins.includes(origin)) {
        return reply.code(403).send({ error: 'Trusted origin required' });
      }
    }
  };
