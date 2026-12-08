import styles from './GridCollectionToggle.module.scss';
import { TbClover, TbCloverFilled } from 'react-icons/tb';
import type { Grid } from '@izeetok/analysis/grid/Grid';
import { useGridCollectionToggle } from './useGridCollectionToggle.ts';

interface GridCollectionToggleProps { grid: Grid | null; disabled?: boolean }
const GridCollectionToggle = ({ grid, disabled = false }: GridCollectionToggleProps) => {
  const model = useGridCollectionToggle(grid, disabled);
  return (
    <span className={styles.control}>
      <button type="button" className={styles.toggle} aria-label={model.label} title={model.label} aria-pressed={model.saved} aria-busy={model.busy} disabled={model.disabled} onClick={model.toggle} data-testid="grid-collection-toggle">
        {model.saved ? <TbCloverFilled aria-hidden="true" /> : <TbClover aria-hidden="true" />}
      </button>
      {model.error && <span role="alert" className={styles.error}>{model.error}</span>}
    </span>
  );
};
export default GridCollectionToggle;
