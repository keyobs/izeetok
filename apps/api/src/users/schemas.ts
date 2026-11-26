export const errorSchema = { type: 'object', required: ['error'], properties: { error: { type: 'string' } } };
export const userErrors = { 400: errorSchema, 401: errorSchema, 403: errorSchema, 404: errorSchema, 409: errorSchema };
export const userSchema = {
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
export const editableUserProperties = {
  email: { type: 'string', format: 'email', maxLength: 254 },
  name: { type: ['string', 'null'], minLength: 1, maxLength: 120, pattern: '\\S' },
};
