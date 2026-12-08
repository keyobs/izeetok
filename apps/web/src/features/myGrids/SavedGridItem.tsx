import styles from './MyGridsPage.module.scss';
import { RiArrowDownSLine, RiEditLine, RiVipCrownLine, RiVipCrownFill } from 'react-icons/ri';
import type { SavedGrid, SavedGridPatch } from '../../data/savedGridsApi.ts';
import { useSavedGridItem } from './useSavedGridItem.ts';
import SavedGridScores from './SavedGridScores.tsx';

interface SavedGridItemProps {
  grid: SavedGrid;
  busy: boolean;
  onSave: (id: string, input: SavedGridPatch) => Promise<void>;
}
const SavedGridItem = ({ grid, busy, onSave }: SavedGridItemProps) => {
  const model = useSavedGridItem(grid, onSave);
  const title = grid.name || 'Grille sans titre';
  const date = new Date(grid.createdAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
  return (
    <li className={styles.item} data-testid="saved-grid-item">
      <form className={styles.cardRow} onSubmit={(event) => { void model.submit(event); }} onKeyDown={(event) => { if (event.key === 'Escape') model.cancel(); }} aria-label={`Grille du ${date}`}>
        <div className={styles.recordMeta} data-testid="saved-grid-meta">
          <time className={styles.date} dateTime={grid.createdAt}>{date}</time>
          <input ref={model.titleRef} className={styles.titleInput} readOnly={!model.isEditing} disabled={busy} maxLength={80} aria-label={`Titre de la grille du ${date}`} data-testid="saved-grid-name"
            value={model.isEditing ? model.draft.name : title} onChange={(event) => model.setDraft((draft) => ({ ...draft, name: event.target.value }))} />
          <button type="button" className={styles.iconButton} onClick={model.edit} disabled={busy || model.isEditing} aria-label={`Modifier ${title}`} aria-pressed={model.isEditing} data-testid="saved-grid-edit"><RiEditLine aria-hidden="true" /></button>
        </div>
        <div className={styles.gridInfo}>
          <div className={styles.balls} data-testid="saved-grid-numbers" aria-label={`Numéros ${grid.numbers.join(', ')} ; étoiles ${grid.stars.join(', ')}`}>
            {grid.numbers.map((number, index) => model.isEditing ? <input key={index} type="text" inputMode="numeric" required pattern="[0-9]{1,2}" maxLength={2} className={styles.ball} aria-label={`Numéro ${index + 1}`} data-testid={`saved-number-${index}`} disabled={busy} value={model.draft.numbers[index]}
              onChange={(event) => model.setDraft((draft) => ({ ...draft, numbers: draft.numbers.map((value, position) => position === index ? event.target.value : value) }))} />
              : <span className={styles.ball} key={index}>{String(number).padStart(2, '0')}</span>)}
            <span className={styles.starGap} aria-hidden="true" />
            {grid.stars.map((star, index) => model.isEditing ? <input key={index} type="text" inputMode="numeric" required pattern="[0-9]{1,2}" maxLength={2} className={`${styles.ball} ${styles.star}`} aria-label={`Étoile ${index + 1}`} data-testid={`saved-star-${index}`} disabled={busy} value={model.draft.stars[index]}
              onChange={(event) => model.setDraft((draft) => ({ ...draft, stars: draft.stars.map((value, position) => position === index ? event.target.value : value) }))} />
              : <span className={`${styles.ball} ${styles.star}`} key={index}>{String(star).padStart(2, '0')}</span>)}
          </div>
          <button type="button" className={`${styles.iconButton} ${styles.favorite}`} disabled={busy || model.isEditing} aria-pressed={grid.isFavorite} aria-label={grid.isFavorite ? `Retirer ${title} des favoris` : `Ajouter ${title} aux favoris`} title={grid.isFavorite ? 'Retirer des favoris' : 'Ajouter aux favoris'} onClick={() => { void model.toggleFavorite(); }} data-testid="saved-grid-favorite-toggle">
            {grid.isFavorite ? <RiVipCrownFill aria-hidden="true" /> : <RiVipCrownLine aria-hidden="true" />}
          </button>
        </div>
        <SavedGridScores grid={grid} />
        <button type="button" className={`${styles.iconButton} ${styles.collapse}`} aria-label={`Détails de ${title}`} aria-expanded={model.isOpen} aria-controls={`saved-detail-${grid.id}`} onClick={model.toggle} data-testid="saved-grid-collapse"><RiArrowDownSLine aria-hidden="true" /></button>
        {model.isEditing ? <div className={styles.editActions}>
          <label><input type="checkbox" checked={model.draft.isFavorite} disabled={busy} onChange={(event) => model.setDraft((draft) => ({ ...draft, isFavorite: event.target.checked }))} data-testid="saved-grid-favorite" /> Favori</label>
          <label><input type="checkbox" checked={model.draft.isPlayed} disabled={busy} onChange={(event) => model.setDraft((draft) => ({ ...draft, isPlayed: event.target.checked }))} data-testid="saved-grid-played" /> Déjà joué</label>
          <button type="submit" disabled={busy} data-testid="saved-grid-save">{busy ? 'Enregistrement…' : 'Enregistrer'}</button>
          <button type="button" className={styles.secondaryButton} disabled={busy} onClick={model.cancel} data-testid="saved-grid-cancel">Annuler</button>
        </div> : (grid.isFavorite || grid.isPlayed) && <div className={styles.statuses}>
          {grid.isFavorite && <span data-testid="saved-grid-favorite-badge"><RiVipCrownFill aria-hidden="true" /> Favori</span>}
          {grid.isPlayed && <span data-testid="saved-grid-played-badge">Déjà joué</span>}
        </div>}
        {model.error && <p role="alert" className={styles.error}>{model.error}</p>}
      </form>
      <div id={`saved-detail-${grid.id}`} className={styles.detail} hidden={!model.isOpen}>À venir</div>
    </li>
  );
};
export default SavedGridItem;
