import type { FastifyInstance } from 'fastify';
import type { DrawQuery, DrawRepository } from './drawRepository.js';

const errorSchema = {
  type: 'object',
  required: ['error'],
  properties: { error: { type: 'string' } },
};

const drawSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['id', 'date', 'numbers', 'stars', 'jackpot', 'source'],
  properties: {
    id: { type: 'string' },
    date: { type: 'string', format: 'date' },
    numbers: { type: 'array', items: { type: 'integer' }, minItems: 5, maxItems: 5 },
    stars: { type: 'array', items: { type: 'integer' }, minItems: 2, maxItems: 2 },
    jackpot: { type: ['string', 'null'] },
    source: { type: 'string' },
  },
};

export const registerDrawRoutes = (app: FastifyInstance, draws: DrawRepository) => {
  app.get<{ Querystring: DrawQuery }>('/draws', {
    schema: {
      querystring: {
        type: 'object',
        additionalProperties: false,
        properties: {
          limit: { type: 'integer', minimum: 1, maximum: 100, default: 50 },
          offset: { type: 'integer', minimum: 0, maximum: 1_000_000, default: 0 },
          from: { type: 'string', format: 'date', pattern: '^\\d{4}-\\d{2}-\\d{2}$' },
          to: { type: 'string', format: 'date', pattern: '^\\d{4}-\\d{2}-\\d{2}$' },
        },
      },
      response: {
        400: errorSchema,
        200: {
          type: 'object',
          required: ['items', 'limit', 'offset'],
          properties: {
            items: { type: 'array', items: drawSchema },
            limit: { type: 'integer' },
            offset: { type: 'integer' },
          },
        },
      },
    },
  }, async (request, reply) => {
    const { from, to, limit, offset } = request.query;
    if (from && to && from > to) return reply.code(400).send({ error: 'Invalid date range' });
    const items = await draws.list(request.query);
    return { items, limit, offset };
  });

  app.get('/draws/latest', { schema: { response: { 200: drawSchema, 404: errorSchema } } }, async (_request, reply) => {
    const draw = await draws.latest();
    return draw ?? reply.code(404).send({ error: 'Draw not found' });
  });

  app.get<{ Params: { id: string } }>('/draws/:id', {
    schema: {
      params: {
        type: 'object',
        required: ['id'],
        properties: { id: { type: 'string', minLength: 1, maxLength: 64, pattern: '^[a-zA-Z0-9_-]+$' } },
      },
      response: { 200: drawSchema, 400: errorSchema, 404: errorSchema },
    },
  }, async (request, reply) => {
    const draw = await draws.byId(request.params.id);
    return draw ?? reply.code(404).send({ error: 'Draw not found' });
  });
};
