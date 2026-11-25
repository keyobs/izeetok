export const readConfig = (env: NodeJS.ProcessEnv) => {
  const databaseUrl = env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL is required');
  let protocol: string;
  try {
    protocol = new URL(databaseUrl).protocol;
  } catch {
    throw new Error('DATABASE_URL must be a valid PostgreSQL URL');
  }
  if (!['postgres:', 'postgresql:'].includes(protocol)) {
    throw new Error('DATABASE_URL must use PostgreSQL');
  }
  const port = Number(env.PORT ?? 3001);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535');
  }
  const origins = env.CORS_ORIGINS ?? (env.NODE_ENV === 'production' ? '' : 'http://localhost:5173');
  const corsOrigins = origins.split(',').map((origin) => origin.trim()).filter(Boolean);
  for (const origin of corsOrigins) {
    let url: URL;
    try { url = new URL(origin); } catch { throw new Error('CORS_ORIGINS must contain exact HTTP origins'); }
    if (!['http:', 'https:'].includes(url.protocol) || url.origin !== origin) {
      throw new Error('CORS_ORIGINS must contain exact HTTP origins');
    }
  }
  const accessCookieName = env.NODE_ENV === 'production' ? '__Host-access_token' : 'access_token';
  return { databaseUrl, port, host: env.HOST ?? '127.0.0.1', corsOrigins, accessCookieName };
};
