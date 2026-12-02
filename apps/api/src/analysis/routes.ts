import type { FastifyInstance } from 'fastify';
import rateLimit from '@fastify/rate-limit';
import { HistoryChangedError, HistoryUnavailableError } from './analysisService.js';
import type { AnalysisService } from './analysisService.js';
import type { Grid } from '@izeetok/analysis/grid/Grid';
import { requireTrustedOrigin } from '../auth/requestGuards.js';

export const registerAnalysisRoutes = (app: FastifyInstance, analysis: AnalysisService, origins: string[]) => {
  app.register(async (scope) => {
    await scope.register(rateLimit, { global: false });
    scope.addHook('onRequest', requireTrustedOrigin(origins));
    scope.addHook('onRequest', async (_request, reply) => { reply.header('Cache-Control', 'no-store'); });
    scope.get('/analysis/history', async (_request, reply) => {
      try { return await analysis.history(); }
      catch (error: unknown) {
        if (error instanceof HistoryUnavailableError) return reply.code(503).send({ error: 'Official history unavailable; import the CSV first' });
        throw error;
      }
    });
    scope.post<{ Body: Grid & { historyRevision: string } }>('/analysis/evaluations', {
      config: { rateLimit: { max: 120, timeWindow: '1 minute' } },
      schema: { body: {
        type: 'object', additionalProperties: false, required: ['numbers', 'stars', 'historyRevision'],
        properties: {
          numbers: { type: 'array', minItems: 5, maxItems: 5, uniqueItems: true, items: { type: 'integer', minimum: 1, maximum: 50 } },
          stars: { type: 'array', minItems: 2, maxItems: 2, uniqueItems: true, items: { type: 'integer', minimum: 1, maximum: 12 } },
          historyRevision: { type: 'string', pattern: '^[a-f0-9]{64}$' },
        },
      } },
    }, async (request, reply) => {
      try { return await analysis.evaluate(request.body, request.body.historyRevision); }
      catch (error: unknown) {
        if (error instanceof HistoryChangedError) return reply.code(409).send({ error: 'Official history changed; reload history' });
        if (error instanceof HistoryUnavailableError) return reply.code(503).send({ error: 'Official history unavailable; import the CSV first' });
        throw error;
      }
    });
  });
};
