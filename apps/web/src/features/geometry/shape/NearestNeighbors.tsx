import styles from './NearestNeighbors.module.scss';
import type { GeometryPageViewModel } from '../useGeometryPage.ts';
import Bubble from '../../../components/bubble/Bubble.tsx';
import GeometrySection from '../shared/GeometrySection.tsx';

type NearestNeighborsProps = Pick<GeometryPageViewModel, 'neighbors' | 'maxNeighborDistance'>;

const NEIGHBOR_COUNT = 10;

const NearestNeighbors = ({ neighbors, maxNeighborDistance }: NearestNeighborsProps) => (
  <GeometrySection
    title="Voisins historiques (proximité géométrique)"
    testId="nearest-neighbors"
    description={
      <>
        Ce ne sont pas les derniers tirages : ce sont, parmi tout l'historique, les {NEIGHBOR_COUNT} dont la
        forme géométrique (somme, écarts, répartition) ressemble le plus à la grille de référence. Une
        ressemblance de forme ne signifie pas une probabilité de sortie plus élevée pour l'un ou l'autre -
        la barre ci-dessous représente juste cette proximité relative, du plus proche au moins proche.
      </>
    }
  >
    <ul className={styles.neighborList}>
      {neighbors.map((neighbor) => {
        const proximity = maxNeighborDistance > 0 ? 1 - neighbor.distance / maxNeighborDistance : 1;
        return (
          <li key={neighbor.item.id} className={styles.neighborRow} data-testid="neighbor-row">
            <span className={styles.neighborDate}>{neighbor.item.date}</span>
            <div className={styles.neighborBubbles}>
              {neighbor.item.numbers.map((n) => (
                <Bubble key={n} value={n} variant="number" />
              ))}
            </div>
            <div
              className={styles.neighborProximity}
              title={`distance ${neighbor.distance.toFixed(3)}`}
              data-testid="neighbor-proximity"
            >
              <span className={styles.neighborProximityFill} style={{ width: `${Math.round(proximity * 100)}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  </GeometrySection>
);

export default NearestNeighbors;
