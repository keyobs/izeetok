import styles from './ReferenceSourceSelector.module.scss';
import type { GeometryPageViewModel, ReferenceSource } from '../useGeometryPage.ts';
import { SOURCE_HINTS, SOURCE_LABELS } from '../useGeometryPage.ts';
import GridForm from '../../../components/summaryGrid/form/GridForm.tsx';
import GridCollectionToggle from '../../myGrids/GridCollectionToggle.tsx';

type ReferenceSourceSelectorProps = Pick<
  GeometryPageViewModel,
  'source' | 'onSourceChange' | 'isEvaluatedSourceAvailable' | 'onCustomGridSubmit'
>;

const ReferenceSourceSelector = ({
  source,
  onSourceChange,
  isEvaluatedSourceAvailable,
  onCustomGridSubmit,
}: ReferenceSourceSelectorProps) => (
  <>
    <div className={styles.sourceSelector} role="radiogroup" aria-label="Grille de référence">
      {(Object.keys(SOURCE_LABELS) as ReferenceSource[]).map((candidate) => (
        <button
          key={candidate}
          type="button"
          role="radio"
          aria-checked={source === candidate}
          className={source === candidate ? styles.sourceButtonActive : styles.sourceButton}
          onClick={() => onSourceChange(candidate)}
          disabled={candidate === 'evaluated' && !isEvaluatedSourceAvailable}
          title={
            candidate === 'evaluated' && !isEvaluatedSourceAvailable
              ? 'Évaluez une grille sur /evaluation pour activer cette option'
              : undefined
          }
          data-testid={`reference-source-${candidate}`}
        >
          {SOURCE_LABELS[candidate]}
        </button>
      ))}
    </div>
    <p className={styles.sourceHint}>{SOURCE_HINTS[source]}</p>

    {source === 'custom' && (
      <GridForm
        onSubmit={onCustomGridSubmit}
        submitLabel="Analyser cette grille"
        submitButtonTestId="custom-grid-submit"
        renderStarsAction={(grid) => <GridCollectionToggle grid={grid} />}
      />
    )}
  </>
);

export default ReferenceSourceSelector;
