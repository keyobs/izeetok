import styles from './NearestNeighbors.module.scss';
import type { GeometryPageViewModel } from '../useGeometryPage.ts';
import { formatDate } from '../core/format.ts';
import Bubble from '../../../components/bubble/Bubble.tsx';
import Star from '../../../components/bubble/Star.tsx';
import Panel from '../shared/Panel.tsx';

type NearestNeighborsProps = Pick<GeometryPageViewModel, 'neighbors'>;

const NearestNeighbors = ({ neighbors }: NearestNeighborsProps) => (
  <Panel title="Voisins historiques" hint="tirages de forme la plus proche" testId="nearest-neighbors">
    <ul className={styles.neighborList}>
      {neighbors.map(({ item, distance }) => {
        // Distances are normalized from 0 (same shape) to 1.
        const proximity = Math.round((1 - distance) * 100);
        return (
          <li key={item.id} className={styles.neighborRow} data-testid="neighbor-row">
            <span className={styles.neighborDate}>{formatDate(item.date)}</span>
            <div className={styles.neighborGrid}>
              <div className={styles.neighborValues}>
                {item.numbers.map((value) => <Bubble key={value} value={value} size="fluid" />)}
                <span className={styles.neighborStars}>
                  {item.stars.map((value) => <Star key={value} value={value} size="fluid" />)}
                </span>
              </div>
              <div
                className={styles.neighborProximity}
                role="img"
                aria-label={`Proximité de forme : ${proximity} %`}
                title={`Proximité de forme : ${proximity} %`}
                data-testid="neighbor-proximity"
              >
                <span style={{ width: `${proximity}%` }} />
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  </Panel>
);

export default NearestNeighbors;
