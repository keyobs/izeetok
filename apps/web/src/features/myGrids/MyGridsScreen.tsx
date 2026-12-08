import styles from './MyGridsPage.module.scss';
import { RiVipCrownFill } from 'react-icons/ri';
import type { MyGridsPageModel } from './useMyGridsPage.ts';
import GridForm from '../../components/summaryGrid/form/GridForm.tsx';
import SavedGridItem from './SavedGridItem.tsx';
import GridCollectionToggle from './GridCollectionToggle.tsx';

const MyGridsScreen = (model: MyGridsPageModel) => (
  <section className={styles.page} aria-labelledby="my-grids-heading" data-testid="my-grids-page">
    <header className={styles.heading}>
      <span className={styles.eyebrow}>Collection personnelle</span>
      <h1 id="my-grids-heading">Mes grilles</h1>
      <p>Vos grilles enregistrées, au fil du temps.</p>
    </header>
    <div>
      <fieldset className={styles.createForm} disabled={model.busy} aria-label="Enregistrer une grille" data-testid="saved-grid-create-form">
        <GridForm key={model.formKey} onSubmit={model.create} submitLabel={model.creating ? 'Enregistrement…' : 'Enregistrer'} submitButtonTestId="saved-grid-create" renderStarsAction={(grid) => <GridCollectionToggle grid={grid} disabled={model.busy} />} />
      </fieldset>
      {model.createError && <p role="alert" className={styles.error}>{model.createError}</p>}
      {model.created && <p role="status" className={styles.createNotice}>Grille enregistrée.</p>}
    </div>
    <div className={styles.listMeta} role="group" aria-label="Filtres des grilles">
      <button type="button" className={styles.favoriteFilter} aria-pressed={model.favoritesOnly} onClick={model.toggleFavorites} data-testid="saved-grids-favorites-filter"><RiVipCrownFill aria-hidden="true" /> Favoris</button>
      {!model.isLoading && <span data-testid="saved-grids-count">{model.items.length}{model.hasMore ? '+' : ''} {model.favoritesOnly ? 'favoris' : model.items.length === 1 && !model.hasMore ? 'grille enregistrée' : 'grilles enregistrées'}</span>}
    </div>
    {model.isLoading ? <p role="status">Chargement de vos grilles…</p> : !model.items.length && model.isError ? <div role="alert"><p>Impossible de charger vos grilles enregistrées.</p><button type="button" onClick={model.retry} data-testid="saved-grids-retry">Réessayer</button></div>
      : !model.items.length ? <p className={styles.empty} data-testid="saved-grids-empty">{model.favoritesOnly ? 'Aucune grille favorite.' : 'Vous n’avez pas encore enregistré de grille.'}</p> : <div>
        <ul className={styles.list}>{model.items.map((grid) => <SavedGridItem key={grid.id} grid={grid} busy={model.busy} onSave={model.save} />)}</ul>
        {model.isError && <div role="alert"><p>Impossible d’actualiser vos grilles enregistrées.</p><button type="button" onClick={model.retry} data-testid="saved-grids-retry">Réessayer</button></div>}
        {model.hasMore && <button type="button" className={styles.moreButton} onClick={model.loadMore} disabled={model.loadingMore} data-testid="saved-grids-more">{model.loadingMore ? 'Chargement…' : 'Afficher plus'}</button>}
      </div>}
  </section>
);
export default MyGridsScreen;
