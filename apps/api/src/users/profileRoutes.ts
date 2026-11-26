import type { FastifyInstance } from 'fastify';
import { requireSession } from '../auth/requireSession.js';
import { disableResponseCaching, requireTrustedOrigin } from '../auth/requestGuards.js';
import type { UserManagement } from './routes.js';
import { userSchema, userErrors, editableUserProperties } from './schemas.js';
import { sessionCookies } from '../auth/cookies.js';

export const registerProfileRoutes = (app: FastifyInstance, options: UserManagement, trustedOrigins: string[]) => {
  app.register(async (scope) => {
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
        // Changing an authentication email needs a separate verification flow.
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
