import styles from './GeometryPage.module.scss';
import Skeleton from '../../components/skeleton/Skeleton.tsx';

interface GeometrySkeletonProps {
  showHeading?: boolean;
}

const GeometrySkeleton = ({ showHeading = false }: GeometrySkeletonProps) => (
  <div className={styles.page} aria-busy="true" role="status" aria-label="Chargement de la géométrie" data-testid="geometry-skeleton">
    {showHeading && <><h1>Géométrie</h1><Skeleton height={40} /></>}
    <div className={styles.dashboard} aria-hidden="true">
      {[0, 1].map((block) => (
        <div className={styles.block} key={block}>
          <Skeleton height={320} />
          <div className={styles.pair}>
            <Skeleton height={260} />
            <Skeleton height={260} />
          </div>
        </div>
      ))}
    </div>
  </div>
);

export default GeometrySkeleton;
