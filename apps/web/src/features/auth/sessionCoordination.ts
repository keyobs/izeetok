const LOCK_NAME = 'izeetok:auth-session';
export const LOGOUT_PENDING_KEY = 'izeetok:logout-pending';
export const AUTH_EVENT_KEY = 'izeetok:auth-event';
let localQueue: Promise<unknown> = Promise.resolve();

export const withSessionLock = <T>(work: () => Promise<T>): Promise<T> => {
  if (typeof navigator !== 'undefined' && navigator.locks) return navigator.locks.request(LOCK_NAME, work);
  // Fallback for environments without Web Locks: serialize in this JS runtime.
  const result = localQueue.then(work, work);
  localQueue = result.catch(() => {});
  return result;
};

export const logoutIsPending = () => {
  try { return localStorage.getItem(LOGOUT_PENDING_KEY) === '1'; } catch { return false; }
};

export const markLogoutPending = (pending: boolean) => {
  try {
    if (pending) localStorage.setItem(LOGOUT_PENDING_KEY, '1');
    else localStorage.removeItem(LOGOUT_PENDING_KEY);
  } catch { /* Cookies and in-memory state still work when storage is unavailable. */ }
};
