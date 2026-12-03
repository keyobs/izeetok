import { HOUR_MS, WAKE_AFTER_MS, readSessionDeadline, refreshDelay } from './sessionPolicy.ts';
import type { SessionDeadline } from './sessionPolicy.ts';
import { AUTH_EVENT_KEY, logoutIsPending, markLogoutPending, withSessionLock } from './sessionCoordination.ts';

export interface AccountUser {
  id: string;
  email: string;
  name: string | null;
  isAdmin: boolean;
  createdAt: string;
  updatedAt: string;
}
export interface Credentials { email: string; password: string }
export interface Registration extends Credentials { name?: string }
export type LogoutReason = 'manual' | 'expired' | null;
export interface AuthState {
  status: 'loading' | 'authenticated' | 'anonymous' | 'unavailable';
  user: AccountUser | null;
  session: SessionDeadline | null;
  isRefreshing: boolean;
  isAuthenticating: boolean;
  isSigningOut: boolean;
  logoutReason: LogoutReason;
  error: string | null;
  logoutError: string | null;
}

export class AuthenticationError extends Error {
  readonly status: number;
  constructor(status: number) {
    super(status === 401 ? 'Adresse e-mail ou mot de passe incorrect.'
      : status === 409 ? 'Cette adresse e-mail est déjà utilisée. Connectez-vous avec votre compte.'
      : status === 429 ? 'Trop de tentatives. Patientez quelques instants avant de réessayer.'
      : 'La demande a échoué. Veuillez réessayer.');
    this.status = status;
  }
}
export class SessionExpiredError extends Error {
  constructor() { super('Votre session a expiré. Connectez-vous pour continuer.'); }
}
export class SessionChangedError extends Error {
  constructor() { super('La session a changé.'); }
}

type AuthEvent = { type: 'login' | 'refresh' | 'logout'; reason?: LogoutReason; sender: string };
interface ClientOptions {
  fetcher?: typeof fetch;
  onClearSession?: () => void;
  now?: () => number;
}
const baseUrl = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');
const emptyState = (status: AuthState['status'] = 'loading', logoutReason: LogoutReason = null): AuthState => ({
  status, user: null, session: null, isRefreshing: false, isAuthenticating: false,
  isSigningOut: false, logoutReason, error: null, logoutError: null,
});

export class AuthClient {
  private state = emptyState();
  private listeners = new Set<() => void>();
  private epoch = 0;
  private generation = 0;
  private protectedRequests = new AbortController();
  private refreshing?: { epoch: number; promise: Promise<boolean> };
  private checking?: { epoch: number; promise: Promise<void> };
  private signingOut?: { epoch: number; promise: Promise<boolean> };
  private timer?: ReturnType<typeof setTimeout>;
  private started = false;
  private hiddenAt: number | null = null;
  private channel?: BroadcastChannel;
  private sender = Math.random().toString(36).slice(2);
  private now: () => number;
  private fetcher: typeof fetch;

  constructor(privateOptions: ClientOptions = {}) {
    this.now = privateOptions.now ?? Date.now;
    this.fetcher = privateOptions.fetcher ?? ((...args) => fetch(...args));
    this.onClearSession = privateOptions.onClearSession ?? (() => {});
  }
  private onClearSession: () => void;

  getSnapshot = () => this.state;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };
  private publish(patch: Partial<AuthState>) {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) listener();
    this.armTimer();
  }
  private assertCurrent(epoch: number) {
    if (epoch !== this.epoch) throw new SessionChangedError();
  }
  private reset(reason: LogoutReason, status: AuthState['status'] = 'anonymous') {
    const clearCache = this.state.user !== null || reason !== null;
    this.epoch++;
    this.generation = 0;
    this.protectedRequests.abort();
    this.protectedRequests = new AbortController();
    if (clearCache) this.onClearSession();
    this.state = emptyState(status, reason);
    this.publish({});
  }
  private expire() {
    const reason = this.state.user ? 'expired' : null;
    this.reset(reason);
    if (reason) this.broadcast('logout', reason);
  }

  private async raw(path: string, options: RequestInit = {}, protectedCall = false) {
    const timeout = new AbortController();
    const timer = setTimeout(() => timeout.abort(new Error('Request timeout')), 15_000);
    const signals = [timeout.signal, ...(options.signal ? [options.signal] : []), ...(protectedCall ? [this.protectedRequests.signal] : [])];
    try {
      return await this.fetcher(`${baseUrl}${path}`, {
        ...options, credentials: 'include', cache: 'no-store', signal: AbortSignal.any(signals),
      });
    } finally { clearTimeout(timer); }
  }
  private async applyResponse(response: Response, epoch: number) {
    const user = await response.json() as AccountUser;
    this.assertCurrent(epoch);
    if (this.state.user && this.state.user.id !== user.id) this.onClearSession();
    this.publish({ user, session: readSessionDeadline(response, this.now()), status: 'authenticated', error: null, logoutReason: null });
    return user;
  }
  private online = () => typeof navigator === 'undefined' || navigator.onLine;
  private async waitOnline(epoch: number) {
    if (this.online()) return;
    const signal = this.protectedRequests.signal;
    await new Promise<void>((resolve, reject) => {
      const finish = () => {
        window.removeEventListener('online', connected);
        signal.removeEventListener('abort', aborted);
      };
      const connected = () => { finish(); resolve(); };
      const aborted = () => { finish(); reject(new SessionChangedError()); };
      window.addEventListener('online', connected);
      signal.addEventListener('abort', aborted, { once: true });
      if (signal.aborted) aborted();
    });
    this.assertCurrent(epoch);
  }

  /** Authenticated requests recover on 401 and replay once; other statuses stay untouched. */
  apiFetch = async (path: string, options: RequestInit = {}): Promise<Response> => {
    if (!path.startsWith('/') || path.startsWith('//') || path.startsWith('/auth/')) {
      // Session inspection is the only auth endpoint eligible for automatic recovery.
      if (path !== '/auth/session') throw new Error('Use login, register, refreshSession or logout for authentication endpoints');
    }
    if (typeof ReadableStream !== 'undefined' && options.body instanceof ReadableStream) throw new Error('A streaming request cannot be replayed');
    const epoch = this.epoch;
    const generation = this.generation;
    const response = await this.raw(path, options, true);
    this.assertCurrent(epoch);
    options.signal?.throwIfAborted();
    if (response.status !== 401) return response;
    if (generation === this.generation && !await this.refreshSession('401')) {
      if (this.state.logoutReason === 'expired') throw new SessionExpiredError();
      this.assertCurrent(epoch);
      throw new SessionExpiredError();
    }
    this.assertCurrent(epoch);
    options.signal?.throwIfAborted();
    const replay = await this.raw(path, options, true);
    this.assertCurrent(epoch);
    if (replay.status === 401) { this.expire(); throw new SessionExpiredError(); }
    return replay;
  };

  refreshSession = (reason: '401' | 'timer' | 'wake' | 'manual' = 'manual'): Promise<boolean> => {
    const epoch = this.epoch;
    if (this.refreshing?.epoch === epoch) return this.refreshing.promise;
    this.publish({ isRefreshing: true });
    const promise = (async () => {
      try {
        await this.waitOnline(epoch);
        return await withSessionLock(async () => {
          this.assertCurrent(epoch);
          if (logoutIsPending()) return false;
          // Another tab may have rotated the shared cookies while we waited for the lock.
          const probe = await this.raw('/auth/session');
          this.assertCurrent(epoch);
          if (probe.status === 204) { this.expire(); return false; }
          if (probe.ok) {
            const deadline = readSessionDeadline(probe, this.now());
            if (reason === '401' || (deadline && (deadline.accessExpiresAt - this.now() > HOUR_MS || deadline.accessExpiresAt >= deadline.sessionExpiresAt))) {
              await this.applyResponse(probe, epoch);
              this.generation++;
              return true;
            }
          } else if (probe.status !== 401) throw new AuthenticationError(probe.status);
          const response = await this.raw('/auth/refresh', { method: 'POST' });
          this.assertCurrent(epoch);
          if (!response.ok) throw new AuthenticationError(response.status);
          this.generation++;
          const profile = await this.raw('/auth/session');
          this.assertCurrent(epoch);
          if (!profile.ok) throw new AuthenticationError(profile.status);
          await this.applyResponse(profile, epoch);
          this.broadcast('refresh');
          return true;
        });
      } catch {
        // Never retry a refresh POST: the server may already have consumed its token.
        if (epoch === this.epoch) this.expire();
        return false;
      } finally {
        if (this.refreshing?.epoch === epoch) this.refreshing = undefined;
        if (epoch === this.epoch) this.publish({ isRefreshing: false });
      }
    })();
    this.refreshing = { epoch, promise };
    return promise;
  };

  reloadUser = (): Promise<void> => {
    const epoch = this.epoch;
    if (this.checking?.epoch === epoch) return this.checking.promise;
    const promise = (async () => {
      try {
        const response = await this.apiFetch('/auth/session');
        this.assertCurrent(epoch);
        if (response.status === 204) { this.expire(); return; }
        if (!response.ok) throw new AuthenticationError(response.status);
        await this.applyResponse(response, epoch);
        const deadline = this.state.session;
        if (deadline && deadline.accessExpiresAt - this.now() <= HOUR_MS && deadline.accessExpiresAt < deadline.sessionExpiresAt) {
          await this.refreshSession('wake');
        }
      } catch (error) {
        if (epoch !== this.epoch || error instanceof SessionExpiredError || error instanceof SessionChangedError) return;
        this.publish({ status: this.state.user ? 'authenticated' : 'unavailable', error: 'Vérification de la session impossible. Réessayez lorsque la connexion est rétablie.' });
      } finally { if (this.checking?.epoch === epoch) this.checking = undefined; }
    })();
    this.checking = { epoch, promise };
    return promise;
  };

  private async authenticate(mode: 'login' | 'register', input: Registration) {
    this.reset(null);
    const epoch = this.epoch;
    this.publish({ isAuthenticating: true });
    try {
      return await withSessionLock(async () => {
        this.assertCurrent(epoch);
        const response = await this.raw(`/auth/${mode}`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input),
        });
        this.assertCurrent(epoch);
        if (!response.ok) throw new AuthenticationError(response.status);
        const user = await this.applyResponse(response, epoch);
        markLogoutPending(false);
        this.broadcast('login');
        return user;
      });
    } finally { if (epoch === this.epoch) this.publish({ isAuthenticating: false }); }
  }
  login = (input: Credentials) => this.authenticate('login', input);
  register = (input: Registration) => this.authenticate('register', input);

  logout = (): Promise<boolean> => {
    if (this.signingOut?.epoch === this.epoch) return this.signingOut.promise;
    this.reset('manual');
    const epoch = this.epoch;
    markLogoutPending(true);
    this.publish({ isSigningOut: true });
    this.broadcast('logout', 'manual');
    // Keep cookie mutations ordered: an older refresh/login must finish BEFORE logout.
    const promise = withSessionLock(async () => {
      this.assertCurrent(epoch);
      if (!this.online()) throw new Error('Offline');
      const response = await this.raw('/auth/logout', { method: 'POST' });
      if (!response.ok) throw new AuthenticationError(response.status);
      if (epoch === this.epoch) { markLogoutPending(false); this.publish({ logoutError: null }); }
      return true;
    }).catch(() => {
      if (epoch === this.epoch) this.publish({ logoutError: 'Déconnexion locale effectuée. La déconnexion du serveur n’a pas pu être confirmée.' });
      return false;
    }).finally(() => {
      if (this.signingOut?.epoch === epoch) this.signingOut = undefined;
      if (epoch === this.epoch) this.publish({ isSigningOut: false });
    });
    this.signingOut = { epoch, promise };
    return promise;
  };

  private armTimer() {
    clearTimeout(this.timer);
    if (!this.started || !this.state.user || !this.state.session) return;
    const session = this.state.session;
    const absolute = session.sessionExpiresAt - this.now();
    if (absolute <= 0) { this.expire(); return; }
    const delay = this.state.isRefreshing ? null : refreshDelay(session, this.now());
    this.timer = setTimeout(() => {
      if (this.state.session && this.state.session.sessionExpiresAt <= this.now()) this.expire();
      else void this.refreshSession('timer');
    }, Math.min(absolute, delay ?? absolute, 2_147_483_647));
  }
  private wake = async () => {
    if (logoutIsPending()) { await this.logout(); return; }
    if (!this.online()) return;
    await this.reloadUser();
  };
  private onVisibility = () => {
    if (document.visibilityState === 'hidden') { this.hiddenAt = this.now(); return; }
    const since = this.hiddenAt;
    this.hiddenAt = null;
    if (since !== null && this.now() - since >= WAKE_AFTER_MS) void this.wake();
  };
  private onFocus = () => {
    if (this.hiddenAt !== null && this.now() - this.hiddenAt >= WAKE_AFTER_MS) {
      this.hiddenAt = null;
      void this.wake();
    } else if (this.state.session && this.state.session.accessExpiresAt <= this.now()) void this.wake();
  };
  private onOnline = () => { void this.wake(); };
  private onEvent = (event: AuthEvent) => {
    if (!event || !['login', 'logout', 'refresh'].includes(event.type)) return;
    if (event.sender === this.sender) return;
    if (event.type === 'logout') this.reset(event.reason ?? 'manual');
    else if (event.type === 'login') { this.reset(null, 'loading'); void this.reloadUser(); }
    else if (event.type === 'refresh' && this.state.user) void this.reloadUser();
  };
  private onStorage = (event: StorageEvent) => {
    if (event.key !== AUTH_EVENT_KEY || !event.newValue) return;
    try { this.onEvent(JSON.parse(event.newValue) as AuthEvent); } catch { /* Ignore unrelated/invalid messages. */ }
  };
  private broadcast(type: AuthEvent['type'], reason?: LogoutReason) {
    const event: AuthEvent = { type, reason, sender: this.sender };
    if (this.channel) this.channel.postMessage(event);
    else try { localStorage.setItem(AUTH_EVENT_KEY, JSON.stringify({ ...event, nonce: Math.random() })); } catch { /* Storage is optional. */ }
  }

  start = () => {
    if (this.started) return;
    this.started = true;
    if (typeof BroadcastChannel !== 'undefined') {
      this.channel = new BroadcastChannel('izeetok-auth');
      this.channel.onmessage = (event: MessageEvent<AuthEvent>) => this.onEvent(event.data);
    }
    window.addEventListener('online', this.onOnline);
    window.addEventListener('focus', this.onFocus);
    window.addEventListener('storage', this.onStorage);
    document.addEventListener('visibilitychange', this.onVisibility);
    if (logoutIsPending()) void this.logout();
    else void this.reloadUser();
    this.armTimer();
  };
  stop = () => {
    this.started = false;
    this.epoch++;
    this.protectedRequests.abort();
    this.protectedRequests = new AbortController();
    clearTimeout(this.timer);
    this.channel?.close();
    this.channel = undefined;
    window.removeEventListener('online', this.onOnline);
    window.removeEventListener('focus', this.onFocus);
    window.removeEventListener('storage', this.onStorage);
    document.removeEventListener('visibilitychange', this.onVisibility);
  };
}
