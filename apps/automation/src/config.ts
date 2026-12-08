export interface CrawlerConfig {
  timezone: string;
  days: string[];
  start: string;
  end: string;
  intervalMs: number;
  timeoutMs: number;
  maxAttempts: number;
  maxBytes: number;
  userAgent: string;
  urlTemplate: string;
}

export const readConfig = (env: NodeJS.ProcessEnv): CrawlerConfig => {
  const integer = (name: string, fallback: number, min: number, max: number) => {
    const value = Number(env[name] ?? fallback);
    if (!Number.isSafeInteger(value) || value < min || value > max) throw new Error(`Invalid ${name}`);
    return value;
  };
  const clock = (name: string, fallback: string) => {
    const value = env[name] ?? fallback;
    if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) throw new Error(`Invalid ${name}`);
    return value;
  };
  const timezone = env.CRAWLER_TIMEZONE ?? 'Europe/Paris';
  new Intl.DateTimeFormat('en', { timeZone: timezone });
  const days = (env.CRAWLER_DRAW_DAYS ?? 'tuesday,friday').split(',').map((v) => v.trim());
  if (!days.length || days.some((d) => !['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].includes(d))) {
    throw new Error('Invalid CRAWLER_DRAW_DAYS');
  }
  const start = clock('CRAWLER_WINDOW_START', '21:10');
  const end = clock('CRAWLER_WINDOW_END', '22:00');
  if (start >= end) throw new Error('The publication window must start before it ends on the same day');
  const urlTemplate = env.FDJ_RESULTS_URL_TEMPLATE ?? 'https://www.fdj.fr/jeux-de-tirage/euromillions-my-million/resultats/{date}';
  const url = new URL(urlTemplate.replace('{date}', 'mardi-01-decembre-2026'));
  if (url.protocol !== 'https:' || url.hostname !== 'www.fdj.fr' || url.port || url.username || url.password
      || url.search || url.hash || !url.pathname.startsWith('/jeux-de-tirage/euromillions-my-million/resultats/')
      || urlTemplate.split('{date}').length !== 2) throw new Error('Invalid FDJ_RESULTS_URL_TEMPLATE');
  const userAgent = env.CRAWLER_USER_AGENT ?? 'EuroMillionsLab-Crawler/0.2';
  if (!userAgent.trim() || /[\r\n]/.test(userAgent)) throw new Error('Invalid CRAWLER_USER_AGENT');
  return {
    timezone, days, start, end, urlTemplate, userAgent,
    intervalMs: integer('CRAWLER_POLL_INTERVAL_MS', 30_000, 1_000, 300_000),
    timeoutMs: integer('CRAWLER_HTTP_TIMEOUT_MS', 10_000, 1, 60_000),
    maxAttempts: integer('CRAWLER_HTTP_MAX_ATTEMPTS', 3, 1, 10),
    maxBytes: integer('CRAWLER_MAX_DOWNLOAD_BYTES', 5_242_880, 1, 20_971_520),
  };
};
