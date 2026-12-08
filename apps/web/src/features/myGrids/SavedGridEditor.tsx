import styles from './MyGridsPage.module.scss';
import { useState } from 'react';
import type { SyntheticEvent } from 'react';
import { gridSchema } from '@izeetok/analysis/grid/Grid';
import type { SavedGrid, SavedGridInput } from './savedGrids.ts';

interface SavedGridEditorProps {
  grid: SavedGrid | null;
  pending: boolean;
  error?: string;
  onSave: (input: SavedGridInput) => void;
  onCancel: () => void;
}
const SavedGridEditor = ({ grid, pending, error, onSave, onCancel }: SavedGridEditorProps) => {
  const [name, setName] = useState(grid?.name ?? '');
  const [numbers, setNumbers] = useState(grid?.numbers.map(String) ?? ['', '', '', '', '']);
  const [stars, setStars] = useState(grid?.stars.map(String) ?? ['', '']);
  const [isFavorite, setIsFavorite] = useState(grid?.isFavorite ?? false);
  const [isPlayed, setIsPlayed] = useState(grid?.isPlayed ?? false);
  const [validationError, setValidationError] = useState('');
  const submit = (event: SyntheticEvent<HTMLFormElement, SubmitEvent>) => {
    event.preventDefault();
    const parsed = gridSchema.safeParse({ numbers: numbers.map(Number), stars: stars.map(Number) });
    if (!parsed.success) { setValidationError('Saisissez 5 numéros distincts de 1 à 50 et 2 étoiles distinctes de 1 à 12.'); return; }
    setValidationError('');
    onSave({ ...parsed.data, name: name.trim() || null, isFavorite, isPlayed });
  };
  return (
    <form className={styles.editor} aria-label={grid ? 'Modifier la grille' : 'Enregistrer une grille'} onSubmit={submit} data-testid="saved-grid-editor">
      <fieldset disabled={pending}>
        <legend>{grid ? 'Modifier la grille' : 'Enregistrer une grille'}</legend>
        <label>Titre<input aria-label="Titre de la grille" data-testid="saved-grid-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={80} /></label>
        <div className={styles.editorGrid}>
          <fieldset><legend>Numéros (1–50)</legend><div className={styles.balls}>
            {numbers.map((value, index) => <input key={index} className={styles.numberInput} type="text" inputMode="numeric" pattern="[0-9]{1,2}" required maxLength={2} aria-label={`Numéro ${index + 1}`} data-testid={`saved-number-${index}`} value={value}
              onChange={(event) => setNumbers((previous) => previous.map((item, position) => position === index ? event.target.value : item))} />)}
          </div></fieldset>
          <fieldset><legend>Étoiles (1–12)</legend><div className={styles.balls}>
            {stars.map((value, index) => <input key={index} className={`${styles.numberInput} ${styles.star}`} type="text" inputMode="numeric" pattern="[0-9]{1,2}" required maxLength={2} aria-label={`Étoile ${index + 1}`} data-testid={`saved-star-${index}`} value={value}
              onChange={(event) => setStars((previous) => previous.map((item, position) => position === index ? event.target.value : item))} />)}
          </div></fieldset>
        </div>
        <div className={styles.flags}>
          <label><input type="checkbox" checked={isFavorite} onChange={(event) => setIsFavorite(event.target.checked)} data-testid="saved-grid-favorite" /> Favori</label>
          <label><input type="checkbox" checked={isPlayed} onChange={(event) => setIsPlayed(event.target.checked)} data-testid="saved-grid-played" /> Déjà joué</label>
        </div>
        <div className={styles.actions}>
          <button type="submit" data-testid="saved-grid-save">{pending ? 'Enregistrement…' : 'Enregistrer'}</button>
          <button type="button" onClick={onCancel} data-testid="saved-grid-cancel">Annuler</button>
        </div>
      </fieldset>
      {(validationError || error) && <p role="alert">{validationError || error}</p>}
    </form>
  );
};
export default SavedGridEditor;
