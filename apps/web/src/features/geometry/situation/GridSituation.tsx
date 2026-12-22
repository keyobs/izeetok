import styles from './GridSituation.module.scss';
import type { GeometryPageViewModel } from '../useGeometryPage.ts';
import { formatCount, formatDate, formatDecimal } from '../core/format.ts';
import Bubble from '../../../components/bubble/Bubble.tsx';
import Star from '../../../components/bubble/Star.tsx';
import Panel from '../shared/Panel.tsx';

type GridSituationProps = Pick<GeometryPageViewModel, 'situation'>;

// Share filling the whole bar: twice the average share of a number (5 in 50)
// or a star (2 in 12), so an average value sits halfway for both.
const FULL_BAR_SHARE = { number: 0.2, star: 1 / 3 };

const GridSituation = ({ situation }: GridSituationProps) => (
  <Panel
    title="Situation de la grille"
    hint="% des tirages · nb de sorties · dernière sortie, sur la période"
    testId="grid-situation"
  >
    <ul className={styles.values}>
      {situation.map(({ kind, value, drawCount, share, lastDate }) => (
        <li key={`${kind}-${value}`} className={styles[kind]} data-testid={`situation-${kind}-${value}`}>
          {kind === 'star' ? <Star value={value} /> : <Bubble value={value} />}
          <div className={styles.callout}>
            <strong>{formatDecimal(share * 100, 1)} %</strong>
            <span className={styles.bar} aria-hidden="true">
              <span style={{ width: `${Math.min(100, (share / FULL_BAR_SHARE[kind]) * 100)}%` }} />
            </span>
            <span className={styles.count}>{formatCount(drawCount, 'tirage')}</span>
            <span className={styles.last}>{lastDate ? `dern. ${formatDate(lastDate)}` : 'aucune sortie'}</span>
          </div>
        </li>
      ))}
    </ul>
  </Panel>
);

export default GridSituation;
