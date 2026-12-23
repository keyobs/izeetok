import type { FastifyInstance } from 'fastify';
import type { GridInput, GridPage, GridRepository } from './gridRepository.js';
import { GridLimitError } from './gridRepository.js';
import type { UserManagement } from '../users/routes.js';
import { requireSession } from '../auth/requireSession.js';
import { disableResponseCaching, requireTrustedOrigin } from '../auth/requestGuards.js';

const numbers = { type: 'array', minItems: 5, maxItems: 5, uniqueItems: true, items: { type: 'integer', minimum: 1, maximum: 50 } };
const stars = { type: 'array', minItems: 2, maxItems: 2, uniqueItems: true, items: { type: 'integer', minimum: 1, maximum: 12 } };
const properties = {
  name: { anyOf: [{ type: 'string', maxLength: 80 }, { type: 'null' }] },
  numbers, stars, isFavorite: { type: 'boolean' }, isPlayed: { type: 'boolean' },
};
const gridSchema = {
  type: 'object', additionalProperties: false,
  required: ['id', 'name', 'numbers', 'stars', 'isFavorite', 'isPlayed', 'createdAt', 'updatedAt'],
  properties: { ...properties, id: { type: 'string' }, createdAt: { type: 'string' }, updatedAt: { type: 'string' } },
};
export const registerGridRoutes = (app: FastifyInstance, grids: GridRepository, auth: UserManagement, origins: string[]) => {
  app.register(async (scope) => {
    scope.decorateRequest('principal', null);
    scope.addHook('onRequest', disableResponseCaching);
    scope.addHook('onRequest', requireSession(auth.sessions, auth.accessCookieName));
    scope.addHook('onRequest', requireTrustedOrigin(origins));
    scope.addHook('preValidation', async (request, reply) => {
      const body = request.body;
      if (!body || typeof body !== 'object') return;
      // Reject coerced status values such as null, 0 or "true" before AJV runs.
      if (('isFavorite' in body && typeof body.isFavorite !== 'boolean') || ('isPlayed' in body && typeof body.isPlayed !== 'boolean')) {
        return reply.code(400).send({ error: 'Invalid status' });
      }
    });
    scope.get<{ Querystring: Partial<GridPage> }>('/users/me/grids', {
      schema: {
        querystring: { type: 'object', additionalProperties: false, properties: {
          limit: { type: 'integer', minimum: 1, maximum: 100 }, offset: { type: 'integer', minimum: 0, maximum: 100_000 },
          isFavorite: { type: 'boolean' },
        } },
        response: { 200: { type: 'object', properties: { items: { type: 'array', items: gridSchema }, hasMore: { type: 'boolean' } } } },
      },
    }, async (request) => {
      const limit = request.query.limit ?? 20;
      const rows = await grids.list(request.principal!.userId, { limit: limit + 1, offset: request.query.offset ?? 0, ...(request.query.isFavorite !== undefined ? { isFavorite: request.query.isFavorite } : {}) });
      return { items: rows.slice(0, limit), hasMore: rows.length > limit };
    });
    scope.post<{ Body: GridInput }>('/users/me/grids', {
      schema: { body: { type: 'object', additionalProperties: false, required: ['numbers', 'stars'], properties }, response: { 201: gridSchema } },
    }, async (request, reply) => {
      try { return reply.code(201).send(await grids.create(request.principal!.userId, request.body)); }
      catch (error) {
        if (error instanceof GridLimitError) return reply.code(409).send({ error: 'Saved grid limit reached', code: 'GRID_LIMIT_REACHED', limit: 50 });
        throw error;
      }
    });
    scope.post<{ Body: Pick<GridInput, 'numbers' | 'stars'> }>('/users/me/grids/lookup', {
      schema: {
        body: { type: 'object', additionalProperties: false, required: ['numbers', 'stars'], properties: { numbers, stars } },
        response: { 200: { type: 'object', properties: { item: { anyOf: [gridSchema, { type: 'null' }] } } } },
      },
    }, async (request) => ({ item: await grids.find(request.principal!.userId, request.body) }));
    scope.delete<{ Params: { id: string } }>('/users/me/grids/:id', {
      schema: {
        params: { type: 'object', additionalProperties: false, required: ['id'], properties: { id: { type: 'string', format: 'uuid' } } },
        response: { 204: { type: 'null' } },
      },
    }, async (request, reply) => {
      if (!await grids.delete(request.principal!.userId, request.params.id)) return reply.code(404).send({ error: 'Grid not found' });
      return reply.code(204).send();
    });
    scope.patch<{ Params: { id: string }; Body: Partial<GridInput> }>('/users/me/grids/:id', {
      schema: {
        params: { type: 'object', additionalProperties: false, required: ['id'], properties: { id: { type: 'string', format: 'uuid' } } },
        body: { type: 'object', additionalProperties: false, minProperties: 1, properties }, response: { 200: gridSchema },
      },
    }, async (request, reply) => {
      if ((request.body.numbers === undefined) !== (request.body.stars === undefined)) {
        return reply.code(400).send({ error: 'Numbers and stars must be updated together' });
      }
      const grid = await grids.update(request.principal!.userId, request.params.id, request.body);
      return grid ?? reply.code(404).send({ error: 'Grid not found' });
    });
  });
};
