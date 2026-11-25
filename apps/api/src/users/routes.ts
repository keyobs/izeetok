import type { FastifyInstance } from 'fastify';
import { requireAdmin } from '../auth/requireAdmin.js';
import type { SessionRepository } from '../auth/sessionRepository.js';
import { EmailAlreadyExistsError } from './userRepository.js';
import type { CreateUserInput, UpdateUserInput, UserPage, UserRepository } from './userRepository.js';

export interface UserManagement {
  users: UserRepository;
  sessions: SessionRepository;
  accessCookieName: string;
}

const errorSchema = { type: 'object', required: ['error'], properties: { error: { type: 'string' } } };
const errors = { 400: errorSchema, 401: errorSchema, 403: errorSchema, 404: errorSchema, 409: errorSchema };
const userSchema = {
  type: 'object', additionalProperties: false,
  required: ['id', 'email', 'name', 'isAdmin', 'createdAt', 'updatedAt'],
  properties: {
    id: { type: 'string', format: 'uuid' },
    email: { type: 'string', format: 'email' },
    name: { type: ['string', 'null'] },
    isAdmin: { type: 'boolean' },
    createdAt: { type: 'string', format: 'date-time' },
    updatedAt: { type: 'string', format: 'date-time' },
  },
};
const editableProperties = {
  email: { type: 'string', format: 'email', maxLength: 254 },
  name: { type: ['string', 'null'], minLength: 1, maxLength: 120, pattern: '\\S' },
};
const idParams = {
  type: 'object', additionalProperties: false, required: ['id'],
  properties: { id: { type: 'string', format: 'uuid' } },
};

export const registerUserRoutes = (app: FastifyInstance, options: UserManagement, trustedOrigins: string[]) => {
  app.register(async (scope) => {
    scope.decorateRequest('principal', null);
    scope.addHook('onRequest', async (_request, reply) => {
      reply.header('Cache-Control', 'no-store');
    });
    scope.addHook('onRequest', requireAdmin(options.sessions, options.accessCookieName));
    scope.addHook('onRequest', async (request, reply) => {
      if (['POST', 'PATCH', 'DELETE'].includes(request.method)) {
        const origin = request.headers.origin;
        if (!origin || !trustedOrigins.includes(origin)) {
          return reply.code(403).send({ error: 'Trusted origin required' });
        }
      }
    });
    scope.setErrorHandler((error, _request, reply) => {
      if (error instanceof EmailAlreadyExistsError) return reply.code(409).send({ error: 'Email already exists' });
      throw error;
    });

    scope.post<{ Body: CreateUserInput }>('/users', {
      schema: {
        body: { type: 'object', additionalProperties: false, required: ['email'], properties: editableProperties },
        response: { ...errors, 201: userSchema },
      },
    }, async (request, reply) => {
      const user = await options.users.create({ email: request.body.email, name: request.body.name });
      request.log.info({ action: 'user.create', actorId: request.principal?.userId, userId: user.id }, 'User created');
      return reply.code(201).header('Location', `/users/${user.id}`).send(user);
    });

    scope.get<{ Querystring: UserPage }>('/users', {
      schema: {
        querystring: {
          type: 'object', additionalProperties: false,
          properties: {
            limit: { type: 'integer', minimum: 1, maximum: 100, default: 50 },
            offset: { type: 'integer', minimum: 0, maximum: 1_000_000, default: 0 },
          },
        },
        response: {
          ...errors,
          200: {
            type: 'object', required: ['items', 'limit', 'offset'],
            properties: { items: { type: 'array', items: userSchema }, limit: { type: 'integer' }, offset: { type: 'integer' } },
          },
        },
      },
    }, async (request) => {
      const { limit, offset } = request.query;
      return { items: await options.users.list({ limit, offset }), limit, offset };
    });

    scope.get<{ Params: { id: string } }>('/users/:id', {
      schema: { params: idParams, response: { ...errors, 200: userSchema } },
    }, async (request, reply) => {
      const user = await options.users.byId(request.params.id);
      return user ?? reply.code(404).send({ error: 'User not found' });
    });

    scope.patch<{ Params: { id: string }; Body: UpdateUserInput }>('/users/:id', {
      schema: {
        params: idParams,
        body: { type: 'object', additionalProperties: false, minProperties: 1, properties: editableProperties },
        response: { ...errors, 200: userSchema },
      },
    }, async (request, reply) => {
      const user = await options.users.update(request.params.id, { email: request.body.email, name: request.body.name });
      if (!user) return reply.code(404).send({ error: 'User not found' });
      request.log.info({ action: 'user.update', actorId: request.principal?.userId, userId: user.id }, 'User updated');
      return user;
    });

    scope.delete<{ Params: { id: string } }>('/users/:id', {
      schema: { params: idParams, response: { ...errors, 204: { type: 'null' } } },
    }, async (request, reply) => {
      const deleted = await options.users.delete(request.params.id);
      if (!deleted) return reply.code(404).send({ error: 'User not found' });
      request.log.info({ action: 'user.delete', actorId: request.principal?.userId, userId: request.params.id }, 'User deleted');
      return reply.code(204).send();
    });
  });
};
