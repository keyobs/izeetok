import Fastify from 'fastify';
import type { FastifyError } from 'fastify';
import cors from '@fastify/cors';
import type { DrawRepository } from './draws/drawRepository.js';
import { registerDrawRoutes } from './draws/routes.js';

interface AppOptions {
  draws: DrawRepository;
  checkDatabase: () => Promise<void>;
  closeDatabase?: () => Promise<void>;
  corsOrigins: string[];
  logger?: boolean;
}

export const buildApp = (options: AppOptions) => {
  const app = Fastify({
    bodyLimit: 64 * 1024,
    ajv: { customOptions: { removeAdditional: false } },
    logger: options.logger ? {
      redact: ['req.headers.authorization', 'req.headers.cookie', 'res.headers["set-cookie"]'],
    } : false,
  });

  app.register(cors, { origin: options.corsOrigins, credentials: true, methods: ['GET', 'OPTIONS'] });
  app.setErrorHandler<FastifyError>((error, request, reply) => {
    if (error.validation) return reply.code(400).send({ error: 'Invalid request' });
    if (error.statusCode && error.statusCode >= 400 && error.statusCode < 500) {
      return reply.code(error.statusCode).send({ error: 'Request rejected' });
    }
    request.log.error({ err: error }, 'Request failed');
    return reply.code(500).send({ error: 'Internal server error' });
  });

  app.get('/health', async () => ({ status: 'ok' }));
  app.get('/health/ready', async (request, reply) => {
    try {
      await options.checkDatabase();
      return { status: 'ok' };
    } catch (error) {
      request.log.error({ err: error }, 'Database unavailable');
      return reply.code(503).send({ status: 'unavailable' });
    }
  });
  if (options.closeDatabase) app.addHook('onClose', options.closeDatabase);
  registerDrawRoutes(app, options.draws);
  return app;
};
