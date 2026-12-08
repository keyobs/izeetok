import { useRef, useState } from 'react';
import type { SyntheticEvent } from 'react';
import { gridSchema } from '@izeetok/analysis/grid/Grid';
import type { SavedGrid, SavedGridPatch } from '../../data/savedGridsApi.ts';
import { SessionChangedError, SessionExpiredError } from '../auth/authClient.ts';

const draftOf = (grid: SavedGrid) => ({
  name: grid.name ?? '', numbers: grid.numbers.map(String), stars: grid.stars.map(String),
  isFavorite: grid.isFavorite, isPlayed: grid.isPlayed,
});
export const useSavedGridItem = (grid: SavedGrid, save: (id: string, input: SavedGridPatch) => Promise<void>) => {
  const [draft, setDraft] = useState(() => draftOf(grid));
  const [isEditing, setEditing] = useState(false);
  const [isOpen, setOpen] = useState(false);
  const [error, setError] = useState('');
  const titleRef = useRef<HTMLInputElement>(null);
  const sending = useRef(false);
  const edit = () => {
    setDraft(draftOf(grid)); setError(''); setEditing(true);
    // Focus only follows the user's explicit edit action.
    requestAnimationFrame(() => { titleRef.current?.focus(); titleRef.current?.select(); });
  };
  const cancel = () => { if (!sending.current) { setDraft(draftOf(grid)); setError(''); setEditing(false); } };
  const submit = async (event: SyntheticEvent<HTMLFormElement, SubmitEvent>) => {
    event.preventDefault();
    if (sending.current || !isEditing) return;
    const parsed = gridSchema.safeParse({ numbers: draft.numbers.map(Number), stars: draft.stars.map(Number) });
    if (!parsed.success) { setError('Saisissez 5 numéros distincts de 1 à 50 et 2 étoiles distinctes de 1 à 12.'); return; }
    sending.current = true; setError('');
    try {
      await save(grid.id, { ...parsed.data, name: draft.name.trim() || null, isFavorite: draft.isFavorite, isPlayed: draft.isPlayed });
      setEditing(false);
    } catch (cause) {
      if (!(cause instanceof SessionChangedError || cause instanceof SessionExpiredError)) {
        setError(cause instanceof Error ? cause.message : 'Enregistrement impossible. Veuillez réessayer.');
      }
    } finally { sending.current = false; }
  };
  const toggleFavorite = async () => {
    if (sending.current || isEditing) return;
    sending.current = true; setError('');
    try { await save(grid.id, { isFavorite: !grid.isFavorite }); }
    catch (cause) {
      if (!(cause instanceof SessionChangedError || cause instanceof SessionExpiredError)) {
        setError(cause instanceof Error ? cause.message : 'Modification du favori impossible. Veuillez réessayer.');
      }
    } finally { sending.current = false; }
  };
  return { toggleFavorite, draft, setDraft, isEditing, isOpen, toggle: () => setOpen((open) => !open), titleRef, edit, cancel, submit, error };
};
