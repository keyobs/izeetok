import styles from './MyGridsPage.module.scss';
import type { MyGridsModel } from './useMyGridsPage.ts';
import SavedGridEditor from './SavedGridEditor.tsx';
import SavedGridItem from './SavedGridItem.tsx';

const MyGridsScreen = (model: MyGridsModel) => (
  <section className={styles.page} aria-labelledby="my-grids-heading" data-testid="my-grids-page">
    <header className={styles.heading}>
      <div><h1 id="my-grids-heading">Mes grilles</h1><p>Votre espace personnel dédié à vos grilles EuroMillions.</p></div>
      <button type="button" onClick={() => model.edit('new')} disabled={model.pending} data-testid="saved-grid-create">Enregistrer une grille</button>
    </header>
    {model.editor && <SavedGridEditor key={model.editor === 'new' ? 'new' : model.editor.id} grid={model.editor === 'new' ? null : model.editor} pending={model.pending} error={model.error} onSave={model.save} onCancel={() => model.edit(null)} />}
    {model.isLoading ? <p role="status">Chargement de vos grilles…</p> : model.isError ? <div role="alert"><p>Impossible de charger vos grilles.</p><button type="button" onClick={model.retry} data-testid="saved-grids-retry">Réessayer</button></div> : !model.items.length ? <p data-testid="saved-grids-empty">Vous n’avez pas encore enregistré de grille.</p> : <>
      <p className={styles.listHeading}>Vos grilles enregistrées · Plus récentes d’abord</p>
      <ul className={styles.list}>{model.items.map((grid) => <SavedGridItem key={grid.id} grid={grid} onEdit={() => { if (!model.pending) model.edit(grid); }} />)}</ul>
      {model.hasMore && <button type="button" disabled={model.loadingMore} onClick={model.loadMore} data-testid="saved-grids-more">{model.loadingMore ? 'Chargement…' : 'Afficher plus'}</button>}
    </>}
  </section>
);
export default MyGridsScreen;
