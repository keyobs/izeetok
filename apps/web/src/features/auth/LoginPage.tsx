import { useState } from 'react';
import type { FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { AuthenticationError, SessionChangedError } from './authClient.ts';
import { useAuth } from './AuthContext.ts';
import IdentityProviders from './IdentityProviders.tsx';
import styles from './LoginPage.module.scss';

type Mode = 'login' | 'register';

const PasswordField = ({ id, label, newPassword = false, confirm = false }: {
  id: string; label: string; newPassword?: boolean; confirm?: boolean;
}) => {
  const [visible, setVisible] = useState(false);
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <div className={styles.password}>
        <input id={id} name={confirm ? 'confirm' : 'password'} type={visible ? 'text' : 'password'}
          autoComplete={newPassword ? 'new-password' : 'current-password'} required
          minLength={newPassword ? 8 : 1} maxLength={128}
          aria-describedby={newPassword && !confirm ? `${id}-hint` : undefined} />
        <button type="button" className={styles.reveal} onClick={() => setVisible(!visible)}
          aria-label={`${visible ? 'Masquer' : 'Afficher'} : ${label}`} aria-pressed={visible}>
          {visible ? 'Masquer' : 'Afficher'}
        </button>
      </div>
      {newPassword && !confirm && <span className={styles.hint} id={`${id}-hint`}>8 caractères minimum.</span>}
    </div>
  );
};

const AccountForm = ({ mode, onSuccess }: { mode: Mode; onSuccess: () => void }) => {
  const [validationError, setValidationError] = useState('');
  const [error, setError] = useState('');
  const { login, register: registerAccount, isAuthenticating } = useAuth();
  const register = mode === 'register';
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isAuthenticating) return;
    setValidationError('');
    setError('');
    const data = new FormData(event.currentTarget);
    const password = String(data.get('password'));
    if (register && password !== data.get('confirm')) {
      setValidationError('Les mots de passe ne correspondent pas.');
      return;
    }
    const name = String(data.get('name') ?? '').trim();
    try {
      const input = { email: String(data.get('email')).trim().toLowerCase(), password, ...(register && name ? { name } : {}) };
      await (register ? registerAccount(input) : login(input));
      onSuccess();
    } catch (cause) {
      if (cause instanceof SessionChangedError) return;
      setError(cause instanceof AuthenticationError ? cause.message : 'Connexion au service impossible. Veuillez réessayer.');
    }
  };

  return (
    <form className={styles.form} onSubmit={submit} aria-label={register ? 'Inscription' : 'Connexion'}>
      <fieldset disabled={isAuthenticating}>
        {register && <div className={styles.field}>
          <label htmlFor="register-name">Nom d’utilisateur <span className={styles.optional}>(facultatif)</span></label>
          <input id="register-name" name="name" autoComplete="nickname" maxLength={120} />
        </div>}
        <div className={styles.field}>
          <label htmlFor={`${mode}-email`}>Adresse e-mail</label>
          <input id={`${mode}-email`} name="email" type="email" autoComplete="email" maxLength={254} required />
        </div>
        <PasswordField id={`${mode}-password`} label="Mot de passe" newPassword={register} />
        {register && <PasswordField id="register-confirm" label="Confirmer le mot de passe" newPassword confirm />}
        {(validationError || error) && <p className={styles.error} role="alert">{validationError || error}</p>}
        <button type="submit" className={styles.submit} aria-busy={isAuthenticating}>
          {isAuthenticating ? 'Veuillez patienter…' : register ? 'Créer mon compte' : 'Me connecter'}
        </button>
      </fieldset>
    </form>
  );
};

const LoginPage = () => {
  const [activeMode, setActiveMode] = useState<Mode>('login');
  const { user, isLoading, logoutReason, error, reloadUser } = useAuth();
  const navigate = useNavigate();
  const onSuccess = () => {
    navigate('/evaluation', { replace: true });
  };

  if (user) return <Navigate to="/evaluation" replace />;
  if (isLoading) return <p role="status">Vérification de votre session…</p>;

  return (
    <div className={styles.page}>
      <header className={styles.heading}>
        <h1>Votre espace EuroMillions Lab</h1>
        <p>Retrouvez vos grilles et suivez les tirages.</p>
      </header>
      {logoutReason === 'expired' && <p className={styles.intro} role="status">Votre session a expiré. Connectez-vous pour continuer.</p>}
      {error && <p role="status">{error} <button type="button" onClick={() => { void reloadUser(); }}>Réessayer</button></p>}
      <div className={styles.switcher} role="group" aria-label="Connexion ou inscription">
        <button type="button" aria-pressed={activeMode === 'login'} onClick={() => setActiveMode('login')}>Connexion</button>
        <button type="button" aria-pressed={activeMode === 'register'} onClick={() => setActiveMode('register')}>Inscription</button>
      </div>
      <div className={styles.columns}>
        <section className={styles.panel} data-active={activeMode === 'login'} aria-labelledby="login-title">
          <h2 id="login-title">Déjà un compte ?</h2>
          <p className={styles.intro}>Connectez-vous à votre espace personnel.</p>
          <AccountForm mode="login" onSuccess={onSuccess} />
          <IdentityProviders />
          <p className={styles.mobilePrompt}>Nouveau sur EuroMillions Lab ? <button type="button" onClick={() => setActiveMode('register')}>Créer un compte</button></p>
        </section>
        <section className={styles.panel} data-active={activeMode === 'register'} aria-labelledby="register-title">
          <h2 id="register-title" className={styles.registrationTitle}>Créez votre compte pour sauvegarder vos explorations</h2>
          <AccountForm mode="register" onSuccess={onSuccess} />
          <IdentityProviders />
          <p className={styles.mobilePrompt}>Vous avez déjà un compte ? <button type="button" onClick={() => setActiveMode('login')}>Se connecter</button></p>
        </section>
      </div>
    </div>
  );
};

export default LoginPage;
