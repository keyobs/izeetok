import { useState } from 'react';
import type { SyntheticEvent } from 'react';
import { SessionChangedError, SessionExpiredError } from '../auth/authClient.ts';
import { useAuth } from '../auth/AuthContext.ts';

export const useAccountPage = () => {
  const auth = useAuth();
  const [editor, setEditor] = useState<'name' | 'delete' | null>(null);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [deleted, setDeleted] = useState(false);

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

  return { ...auth, editor, pending, notice, error, deleted, edit, saveName, deleteAccount };
};

export type AccountPageViewModel = ReturnType<typeof useAccountPage>;
