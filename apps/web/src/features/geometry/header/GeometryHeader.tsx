import styles from './GeometryHeader.module.scss';
import { TEMPORAL_WINDOWS } from '@izeetok/analysis/scoring/TemporalWindow';
import type { TemporalWindow } from '@izeetok/analysis/scoring/TemporalWindow';
import type { GeometryPageViewModel, ReferenceSource } from '../useGeometryPage.ts';
import { formatCount, formatDate } from '../core/format.ts';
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

const yearsLabel = (window: TemporalWindow): string => {
  if (window === 'all') return 'Tout';
  return window === 1 ? '1 an' : `${window} ans`;
};

const WINDOW_CHOICES = TEMPORAL_WINDOWS.map((window) => ({ value: window, label: yearsLabel(window) }));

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
      <p>Situer une grille dans l'historique des tirages</p>
    </div>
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
    <ChoiceGroup
      label="Période"
      ariaLabel="Période analysée"
      choices={WINDOW_CHOICES}
      selected={selectedWindow}
      onSelect={onSelectWindow}
      testIdPrefix="window-toggle"
    />
    {period && (
      <p className={styles.period} aria-live="polite" data-testid="geometry-period">
        {formatCount(points.length, 'tirage')} · {formatDate(period.from)} → {formatDate(period.to)}
      </p>
    )}
  </header>
);

export default GeometryHeader;
