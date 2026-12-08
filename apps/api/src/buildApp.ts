import Fastify from 'fastify';
import type { FastifyError } from 'fastify';
import cors from '@fastify/cors';
import cookie from '@fastify/cookie';
import type { DrawRepository } from './draws/drawRepository.js';
import { registerDrawRoutes } from './draws/routes.js';
import { registerUserRoutes } from './users/routes.js';
import type { UserManagement } from './users/routes.js';
import { registerProfileRoutes } from './users/profileRoutes.js';
import { registerAuthRoutes } from './auth/routes.js';
import type { Authentication } from './auth/authentication.js';
import { sessionMetadataHeaders } from './auth/cookies.js';
import type { AnalysisService } from './analysis/analysisService.js';
import { registerAnalysisRoutes } from './analysis/routes.js';
import type { GridRepository } from './grids/gridRepository.js';
import { registerGridRoutes } from './grids/routes.js';

interface AppOptions {
  draws: DrawRepository;
  checkDatabase: () => Promise<void>;
  closeDatabase?: () => Promise<void>;
  corsOrigins: string[];
  logger?: boolean;
  deploymentManifest?: string;
  userManagement?: UserManagement;
  authentication?: Authentication;
  analysis?: AnalysisService;
  grids?: GridRepository;
}

export const buildApp = (options: AppOptions) => {
  const app = Fastify({
    bodyLimit: 64 * 1024,
    ajv: { customOptions: { removeAdditional: false } },
    logger: options.logger ? {
      redact: ['req.headers.authorization', 'req.headers.cookie', 'res.headers["set-cookie"]'],
    } : false,
  });

  app.register(cors, { origin: options.corsOrigins, credentials: true, exposedHeaders: sessionMetadataHeaders, methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'] });
  app.register(cookie);
  app.setErrorHandler<FastifyError>((error, request, reply) => {
    if (error.validation) return reply.code(400).send({ error: 'Invalid request' });
    if (error.statusCode && error.statusCode >= 400 && error.statusCode < 500) {
      return reply.code(error.statusCode).send({ error: 'Request rejected' });
    }
    request.log.error({ err: error }, 'Request failed');
    return reply.code(500).send({ error: 'Internal server error' });
  });

  app.get('/health', async () => ({ status: 'ok' }));
  if (options.deploymentManifest) {
    app.get('/pulsepit-deployment.json', async (_request, reply) => {
      return reply.header('Cache-Control', 'no-store').type('application/json').send(options.deploymentManifest);
    });
  }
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
  if (options.analysis) registerAnalysisRoutes(app, options.analysis, options.corsOrigins);
  if (options.userManagement) {
    if (options.grids) registerGridRoutes(app, options.grids, options.userManagement, options.corsOrigins);
    if (options.authentication) registerAuthRoutes(app, options.authentication, options.userManagement, options.corsOrigins);
    registerProfileRoutes(app, options.userManagement, options.corsOrigins, options.authentication);
    registerUserRoutes(app, options.userManagement, options.corsOrigins);
  }
  return app;
};
