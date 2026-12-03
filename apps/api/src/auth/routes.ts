import rateLimit from '@fastify/rate-limit';
import type { FastifyInstance } from 'fastify';
import type { Authentication, Credentials, Registration } from './authentication.js';
import { sessionCookies, setSessionMetadata, validOpaqueToken } from './cookies.js';
import { disableResponseCaching, requireTrustedOrigin } from './requestGuards.js';
import { editableUserProperties, errorSchema, userErrors, userSchema } from '../users/schemas.js';
import { EmailAlreadyExistsError } from '../users/userRepository.js';
import type { UserManagement } from '../users/routes.js';
import { requireSession } from './requireSession.js';

export const registerAuthRoutes = (app: FastifyInstance, auth: Authentication, management: UserManagement, origins: string[]) => {
  app.register(async (scope) => {
    await scope.register(rateLimit, { global: false });
    scope.addHook('onRequest', disableResponseCaching);
    scope.addHook('onRequest', requireTrustedOrigin(origins));
    scope.decorateRequest('principal', null);
    const cookies = sessionCookies(management.accessCookieName);
    const errors = { ...userErrors, 429: errorSchema };
    const credentialProperties = {
      email: editableUserProperties.email,
      password: { type: 'string', minLength: 1, maxLength: 128 },
    };

    scope.get('/auth/session', {
      onRequest: async (request, reply) => {
        // An anonymous visit needs no recovery; an expired access cookie may still have a refresh cookie.
        if (!request.cookies[cookies.accessName] && !request.cookies[cookies.refreshName]) {
          return reply.code(204).send();
        }
        return requireSession(management.sessions, management.accessCookieName)(request, reply);
      },
      schema: { response: { ...errors, 200: userSchema, 204: { type: 'null' } } },
    }, async (request, reply) => {
      const principal = request.principal!;
      const user = await management.users.byId(principal.userId);
      if (!user) return reply.code(401).send({ error: 'Authentication required' });
      setSessionMetadata(reply, principal.accessExpiresAt, principal.sessionExpiresAt);
      return user;
    });

    scope.post<{ Body: Registration }>('/auth/register', {
      config: { rateLimit: { max: 5, timeWindow: '1 hour' } },
      schema: {
        body: { type: 'object', additionalProperties: false, required: ['email', 'password'], properties: {
          ...credentialProperties, password: { type: 'string', minLength: 8, maxLength: 128 }, name: editableUserProperties.name,
        } },
        response: { ...errors, 201: userSchema },
      },
    }, async (request, reply) => {
      try {
        const result = await auth.register(request.body);
        cookies.set(reply, result.tokens);
        request.log.info({ action: 'user.register', userId: result.user.id }, 'Account registered');
        return reply.code(201).send(result.user);
      } catch (error) {
        if (error instanceof EmailAlreadyExistsError) return reply.code(409).send({ error: 'Email already exists' });
        throw error;
      }
    });

    scope.post<{ Body: Credentials }>('/auth/login', {
      config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
      schema: {
        body: { type: 'object', additionalProperties: false, required: ['email', 'password'], properties: credentialProperties },
        response: { ...errors, 200: userSchema },
      },
    }, async (request, reply) => {
      const result = await auth.login(request.body);
      if (!result) return reply.code(401).send({ error: 'Invalid credentials' });
      cookies.set(reply, result.tokens);
      request.log.info({ action: 'user.login', userId: result.user.id }, 'Account signed in');
      return result.user;
    });

    scope.post('/auth/refresh', {
      config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
      schema: { response: { ...errors, 204: { type: 'null' } } },
    }, async (request, reply) => {
      const token = request.cookies[cookies.refreshName];
      const tokens = validOpaqueToken(token) ? await auth.refresh(token) : null;
      if (!tokens) {
        cookies.clear(reply);
        return reply.code(401).send({ error: 'Authentication required' });
      }
      cookies.set(reply, tokens);
      return reply.code(204).send();
    });

    scope.post('/auth/logout', {
      config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
      schema: { response: { ...errors, 204: { type: 'null' } } },
    }, async (request, reply) => {
      const access = request.cookies[cookies.accessName];
      const refresh = request.cookies[cookies.refreshName];
      await auth.logout(validOpaqueToken(access) ? access : undefined, validOpaqueToken(refresh) ? refresh : undefined);
      cookies.clear(reply);
      return reply.code(204).send();
    });
  });
};
