import { useState } from 'react';
import type { SyntheticEvent } from 'react';
import { SessionChangedError, SessionExpiredError } from '../auth/authClient.ts';
import { useAuth } from '../auth/AuthContext.ts';

export const useAccountPage = () => {
  const auth = useAuth();
  const [editor, setEditor] = useState<'delete' | null>(null);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [deleted, setDeleted] = useState(false);
  const [passwordChanged, setPasswordChanged] = useState(false);
  const [emailChanged, setEmailChanged] = useState(false);

  const edit = (next: typeof editor) => {
    setEditor(next);
    setError('');
    setNotice('');
  };
  const reportError = (cause: unknown) => {
    if (cause instanceof SessionChangedError || cause instanceof SessionExpiredError) return;
    setError(cause instanceof Error ? cause.message : 'Le service est indisponible. Veuillez réessayer.');
  };
  const saveName = async (event: SyntheticEvent<HTMLFormElement, SubmitEvent>) => {
    event.preventDefault();
    if (pending) return;
    const name = String(new FormData(event.currentTarget).get('name') ?? '').trim();
    setPending(true);
    setError('');
    setNotice('');
    try {
      const response = await auth.apiFetch('/users/me', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name || null }),
      });
      if (!response.ok) throw new Error('Votre nom n’a pas pu être enregistré. Veuillez réessayer.');
      await auth.reloadUser();
      setEditor(null);
      setNotice('Votre nom d’utilisateur a été enregistré.');
    } catch (cause) { reportError(cause); }
    finally { setPending(false); }
  };
  const deleteAccount = async (event: SyntheticEvent<HTMLFormElement, SubmitEvent>) => {
    event.preventDefault();
    if (pending || new FormData(event.currentTarget).get('confirmation') !== 'SUPPRIMER') return;
    setPending(true);
    setError('');
    try {
      const response = await auth.apiFetch('/users/me', { method: 'DELETE' });
      if (!response.ok) throw new Error('Votre compte n’a pas pu être supprimé. Veuillez réessayer.');
      setDeleted(true);
      await auth.logout();
    } catch (cause) { reportError(cause); }
    finally { setPending(false); }
  };

  const savePassword = async (event: SyntheticEvent<HTMLFormElement, SubmitEvent>) => {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(event.currentTarget);
    const currentPassword = String(data.get('currentPassword') ?? '');
    const newPassword = String(data.get('newPassword') ?? '');
    setNotice('');
    setError('');
    if (newPassword !== data.get('confirmPassword')) {
      setError('Les nouveaux mots de passe ne correspondent pas.');
      return;
    }
    if (currentPassword === newPassword) {
      setError('Choisissez un mot de passe différent du mot de passe actuel.');
      return;
    }
    setPending(true);
    try {
      const response = await auth.apiFetch('/users/me/password', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      if (!response.ok) throw new Error(response.status === 403 ? 'Le mot de passe actuel est incorrect ou a été modifié.'
        : response.status === 429 ? 'Trop de tentatives. Patientez une minute avant de réessayer.'
        : 'Votre mot de passe n’a pas pu être modifié. Veuillez réessayer.');
      setPasswordChanged(true);
      await auth.logout();
    } catch (cause) { reportError(cause); }
    finally { setPending(false); }
  };

  const saveEmail = async (event: SyntheticEvent<HTMLFormElement, SubmitEvent>) => {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(event.currentTarget);
    const email = String(data.get('email') ?? '').trim().toLowerCase();
    const currentPassword = String(data.get('currentPassword') ?? '');
    setNotice('');
    setError('');
    if (email === auth.user?.email.toLowerCase()) {
      setError('Saisissez une adresse différente de votre adresse actuelle.');
      return;
    }
    setPending(true);
    try {
      const response = await auth.apiFetch('/users/me/email', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, currentPassword }),
      });
      if (!response.ok) throw new Error(response.status === 403 ? 'Le mot de passe actuel est incorrect ou a été modifié.'
        : response.status === 409 ? 'Cette adresse e-mail est déjà utilisée.'
        : response.status === 429 ? 'Trop de tentatives. Patientez une minute avant de réessayer.'
        : 'Votre adresse e-mail n’a pas pu être modifiée. Veuillez réessayer.');
      setEmailChanged(true);
      await auth.logout();
    } catch (cause) { reportError(cause); }
    finally { setPending(false); }
  };

  return { ...auth, editor, pending, notice, error, deleted, passwordChanged, emailChanged, edit, saveName, saveEmail, savePassword, deleteAccount };
};

export type AccountPageViewModel = ReturnType<typeof useAccountPage>;
