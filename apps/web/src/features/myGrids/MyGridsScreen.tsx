import styles from './MyGridsPage.module.scss';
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
    {model.isLoading ? <p role="status">Chargement de vos grilles…</p> : !model.items.length && model.isError ? <div role="alert"><p>Impossible de charger vos grilles enregistrées.</p><button type="button" onClick={model.retry} data-testid="saved-grids-retry">Réessayer</button></div>
      : !model.items.length ? <p className={styles.empty} data-testid="saved-grids-empty">Vous n’avez pas encore enregistré de grille.</p> : <div>
        <div className={styles.listMeta}><span data-testid="saved-grids-count">{model.items.length}{model.hasMore ? '+' : ''} {model.items.length === 1 && !model.hasMore ? 'grille enregistrée' : 'grilles enregistrées'}</span><span>Plus récentes d’abord</span></div>
        <ul className={styles.list}>{model.items.map((grid) => <SavedGridItem key={grid.id} grid={grid} busy={model.busy} onSave={model.save} />)}</ul>
        {model.isError && <div role="alert"><p>Impossible d’actualiser vos grilles enregistrées.</p><button type="button" onClick={model.retry} data-testid="saved-grids-retry">Réessayer</button></div>}
        {model.hasMore && <button type="button" className={styles.moreButton} onClick={model.loadMore} disabled={model.loadingMore} data-testid="saved-grids-more">{model.loadingMore ? 'Chargement…' : 'Afficher plus'}</button>}
      </div>}
  </section>
);
export default MyGridsScreen;
