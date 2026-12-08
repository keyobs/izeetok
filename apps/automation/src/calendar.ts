const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const months = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];
const frenchDays = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];

export const validateDate = (date: string): string => {
  const parsed = new Date(`${date}T12:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    throw new Error('Expected a valid date in YYYY-MM-DD format');
  }
  return date;
};

export const dateSlug = (date: string): string => {
  validateDate(date);
  const parsed = new Date(`${date}T12:00:00Z`);
  return `${frenchDays[parsed.getUTCDay()]}-${date.slice(8)}-${months[parsed.getUTCMonth()]}-${date.slice(0, 4)}`;
};

export const localTime = (instant: Date, timezone: string) => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(instant);
  const part = (name: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === name)!.value;
  const date = `${part('year')}-${part('month')}-${part('day')}`;
  return {
    date, time: `${part('hour')}:${part('minute')}`,
    day: days[new Date(`${date}T12:00:00Z`).getUTCDay()],
  };
};
