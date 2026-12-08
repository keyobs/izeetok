// JSON helpers over sessionStorage: values survive a reload but not the end
// of the tab. Reads return the raw parsed value; callers narrow it (e.g. with
// a zod schema) since anything may have been written under a key.

export const readSessionJSON = (key: string): unknown => {
  const raw = sessionStorage.getItem(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

export const writeSessionJSON = <T>(key: string, value: T): void => {
  sessionStorage.setItem(key, JSON.stringify(value));
};

export const removeSessionItem = (key: string): void => {
  sessionStorage.removeItem(key);
};

export const clearSessionStorage = (): void => {
  sessionStorage.clear();
};
