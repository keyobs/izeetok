import styles from './GeometryHeader.module.scss';
import type { GeometryPageViewModel, ReferenceSource } from '../useGeometryPage.ts';
import { formatCount, formatDate } from '../core/format.ts';
import BubbleHelper from '@components/feedbacks/BubbleHelper.tsx';
import PeriodSelector from '@components/periodSelector/PeriodSelector.tsx';
import ChoiceGroup from './ChoiceGroup.tsx';

type GeometryHeaderProps = Pick<
  GeometryPageViewModel,
  'source' | 'onSourceChange' | 'isEvaluatedSourceAvailable' | 'selectedWindow' | 'onSelectWindow' | 'period' | 'points'
>;

const SOURCE_LABELS: Record<ReferenceSource, string> = {
  latest: 'Dernier tirage',
  evaluated: 'Grille évaluée',
  custom: 'Saisie libre',
};

const GeometryHeader = ({
  source,
  onSourceChange,
  isEvaluatedSourceAvailable,
  selectedWindow,
  onSelectWindow,
  period,
  points,
}: GeometryHeaderProps) => (
  <header className={styles.header}>
    <div className={styles.heading}>
      <h1>Géométrie</h1>
      <BubbleHelper label="À propos de Géométrie" content="Situer une grille dans l'historique des tirages." testId="geometry-help" />
    </div>
    <div className={styles.filters}>
      <ChoiceGroup
        label="Grille"
        ariaLabel="Grille de référence"
        choices={(Object.keys(SOURCE_LABELS) as ReferenceSource[]).map((value) => ({
          value,
          label: SOURCE_LABELS[value],
          disabledReason: value === 'evaluated' && !isEvaluatedSourceAvailable
            ? 'Évaluez une grille sur /evaluation pour activer cette option'
            : undefined,
        }))}
        selected={source}
        onSelect={onSourceChange}
        testIdPrefix="reference-source"
      />
      {/* The period it covers sits right under the period filter. */}
      <div className={styles.periodGroup}>
        <div className={styles.periodFilter}>
          <span className={styles.filterLabel} aria-hidden="true">Période</span>
          <PeriodSelector selected={selectedWindow} onSelect={onSelectWindow} ariaLabel="Période analysée" />
        </div>
        {period && (
          <p className={styles.period} aria-live="polite" data-testid="geometry-period">
            {formatCount(points.length, 'tirage')} · {formatDate(period.from)} → {formatDate(period.to)}
          </p>
        )}
      </div>
    </div>
  </header>
);

export default GeometryHeader;
