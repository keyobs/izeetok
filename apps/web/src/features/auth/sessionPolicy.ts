export interface SessionDeadline {
  accessExpiresAt: number;
  sessionExpiresAt: number;
}

export const HOUR_MS = 3_600_000;
export const WAKE_AFTER_MS = 5 * 60_000;

export const readSessionDeadline = (response: Response, now: number): SessionDeadline | null => {
  const access = Date.parse(response.headers.get('X-Access-Expires-At') ?? '');
  const absolute = Date.parse(response.headers.get('X-Session-Expires-At') ?? '');
  const server = Date.parse(response.headers.get('X-Server-Time') ?? '');
  if (![access, absolute, server].every(Number.isFinite)) return null;
  // Schedule against server time, even when the user's clock is inaccurate.
  return { accessExpiresAt: now + access - server, sessionExpiresAt: now + absolute - server };
};

export const refreshDelay = (session: SessionDeadline, now: number): number | null => {
  // A token capped by the absolute session deadline cannot be extended.
  if (session.accessExpiresAt >= session.sessionExpiresAt) return null;
  const remaining = Math.max(0, session.accessExpiresAt - now);
  return remaining > 2 * HOUR_MS ? remaining - HOUR_MS : Math.max(1000, remaining / 2);
};
