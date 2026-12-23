import styles from './DrawsPage.module.scss';
import type { DrawsPageViewModel } from './useDrawsPage.ts';
import DataLoadError from '@components/dataLoadError/DataLoadError.tsx';
import PeriodSelector from '@components/periodSelector/PeriodSelector.tsx';

const highlightedCell = (values: readonly number[], highlightValues: readonly number[] | undefined) => (
  <div className={styles.badgeRow}>
    {values.map((value) => (
      <span
        key={value}
        className={highlightValues?.includes(value) ? `${styles.badge} ${styles.badgeMatched}` : styles.badge}
      >
        {value}
      </span>
    ))}
  </div>
);

const DrawsScreen = ({
  isLoading,
  isDrawsError,
  onRetryDraws,
  hasData,
  rows,
  selectedWindow,
  onSelectWindow,
  isHighlightOn,
  onToggleHighlight,
  isHighlightAvailable,
  highlightGrid,
}: DrawsPageViewModel) => (
  <div className={styles.page}>
    <h1>Tirages</h1>

    {isLoading && <p>Chargement...</p>}
    {isDrawsError && <DataLoadError onRetry={onRetryDraws} />}

    {hasData && (
      <>
        <div className={styles.toolbar}>
          <PeriodSelector selected={selectedWindow} onSelect={onSelectWindow} ariaLabel="Période affichée" />
          <span aria-live="polite" data-testid="draws-count">{rows.length} {rows.length > 1 ? 'tirages' : 'tirage'}</span>
          <button
            type="button"
            className={styles.highlightToggle}
            aria-pressed={isHighlightOn}
            onClick={onToggleHighlight}
            disabled={!isHighlightAvailable}
            title={isHighlightAvailable ? undefined : `Définir une grille pour voir l'historique`}
            data-testid="highlight-toggle"
          >
            {isHighlightOn ? 'Masquer mes numéros' : 'Identifier mes numéros'}
          </button>
        </div>
        <div className={styles.tableWrapper}>
          <table className={styles.table} data-testid="draws-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Numéros</th>
                <th>Étoiles</th>
                <th>Somme</th>
                <th>Amplitude</th>
                <th>Parité</th>
                <th>Signature</th>
                <th>Distance au précédent</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.draw.id} data-testid="draw-row">
                  <td>{row.draw.date}</td>
                  <td>{highlightedCell(row.draw.numbers, highlightGrid?.numbers)}</td>
                  <td>{highlightedCell(row.draw.stars, highlightGrid?.stars)}</td>
                  <td>{row.sum}</td>
                  <td>{row.range}</td>
                  <td>
                    {row.oddCount} impair / {row.evenCount} pair
                  </td>
                  <td>{row.signature}</td>
                  <td>{row.distanceToPrevious === null ? '—' : row.distanceToPrevious.toFixed(3)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </>
    )}
  </div>
);

export default DrawsScreen;
