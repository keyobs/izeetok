import type { FastifyInstance } from 'fastify';
import rateLimit from '@fastify/rate-limit';
import type { Authentication, EmailChange, PasswordChange } from '../auth/authentication.js';
import { EmailAlreadyExistsError } from './userRepository.js';
import { requireSession } from '../auth/requireSession.js';
import { disableResponseCaching, requireTrustedOrigin } from '../auth/requestGuards.js';
import type { UserManagement } from './routes.js';
import { userSchema, userErrors, editableUserProperties, errorSchema } from './schemas.js';
import { sessionCookies } from '../auth/cookies.js';

export const registerProfileRoutes = (app: FastifyInstance, options: UserManagement, trustedOrigins: string[], auth?: Authentication) => {
  app.register(async (scope) => {
    await scope.register(rateLimit, { global: false });
    scope.decorateRequest('principal', null);
    scope.addHook('onRequest', disableResponseCaching);
    scope.addHook('onRequest', requireSession(options.sessions, options.accessCookieName));
    scope.addHook('onRequest', requireTrustedOrigin(trustedOrigins));

    scope.get('/users/me', { schema: { response: { ...userErrors, 200: userSchema } } }, async (request, reply) => {
      const user = await options.users.byId(request.principal!.userId);
      return user ?? reply.code(404).send({ error: 'User not found' });
    });

    scope.patch<{ Body: { name: string | null } }>('/users/me', {
      schema: {
        // Credentials are updated through dedicated routes with password verification.
        body: { type: 'object', additionalProperties: false, required: ['name'], properties: { name: editableUserProperties.name } },
        response: { ...userErrors, 200: userSchema },
      },
    }, async (request, reply) => {
      const id = request.principal!.userId;
      const user = await options.users.update(id, { name: request.body.name });
      if (!user) return reply.code(404).send({ error: 'User not found' });
      request.log.info({ action: 'user.profile.update', actorId: id, userId: id }, 'Profile updated');
      return user;
    });

    if (auth) scope.patch<{ Body: EmailChange }>('/users/me/email', {
      config: { rateLimit: { max: 5, timeWindow: '1 minute' } },
      schema: {
        body: { type: 'object', additionalProperties: false, required: ['currentPassword', 'email'], properties: {
          currentPassword: { type: 'string', minLength: 1, maxLength: 128 },
          email: editableUserProperties.email,
        } },
        response: { ...userErrors, 429: errorSchema, 204: { type: 'null' } },
      },
    }, async (request, reply) => {
      const id = request.principal!.userId;
      try {
        if (!await auth.changeEmail(id, request.body)) {
          return reply.code(403).send({ error: 'Current password is incorrect or has changed' });
        }
      } catch (error) {
        if (error instanceof EmailAlreadyExistsError) return reply.code(409).send({ error: 'Email already exists' });
        throw error;
      }
      sessionCookies(options.accessCookieName).clear(reply);
      request.log.info({ action: 'user.email.update', actorId: id, userId: id }, 'Email updated and sessions revoked');
      return reply.code(204).send();
    });

    if (auth) scope.patch<{ Body: PasswordChange }>('/users/me/password', {
      config: { rateLimit: { max: 5, timeWindow: '1 minute' } },
      schema: {
        body: { type: 'object', additionalProperties: false, required: ['currentPassword', 'newPassword'], properties: {
          currentPassword: { type: 'string', minLength: 1, maxLength: 128 },
          newPassword: { type: 'string', minLength: 8, maxLength: 128 },
        } },
        response: { ...userErrors, 429: errorSchema, 204: { type: 'null' } },
      },
    }, async (request, reply) => {
      if (request.body.currentPassword === request.body.newPassword) {
        return reply.code(400).send({ error: 'Choose a different password' });
      }
      const id = request.principal!.userId;
      if (!await auth.changePassword(id, request.body)) {
        return reply.code(403).send({ error: 'Current password is incorrect or has changed' });
      }
      sessionCookies(options.accessCookieName).clear(reply);
      request.log.info({ action: 'user.password.update', actorId: id, userId: id }, 'Password updated and sessions revoked');
      return reply.code(204).send();
    });

    scope.delete('/users/me', {
      schema: { response: { ...userErrors, 204: { type: 'null' } } },
    }, async (request, reply) => {
      const id = request.principal!.userId;
      if (!await options.users.delete(id)) return reply.code(404).send({ error: 'User not found' });
      sessionCookies(options.accessCookieName).clear(reply);
      request.log.info({ action: 'user.profile.delete', actorId: id, userId: id }, 'Own account deleted');
      return reply.code(204).send();
    });
  });
};
