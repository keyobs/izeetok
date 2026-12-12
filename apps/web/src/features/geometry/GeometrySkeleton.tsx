import styles from './GeometryPage.module.scss';
import sectionStyles from './shared/GeometrySection.module.scss';
import Skeleton from '../../components/skeleton/Skeleton.tsx';

interface GeometrySkeletonProps {
  showHeading?: boolean;
}

const GeometrySkeleton = ({ showHeading = false }: GeometrySkeletonProps) => (
  <div className={styles.page} aria-busy="true" role="status" aria-label="Chargement de la géométrie" data-testid="geometry-skeleton">
    {showHeading && <><h1>Géométrie</h1><Skeleton height={100} width="62ch" /></>}
    {showHeading && <Skeleton height={100} />}
    {[300, 300, 250].map((height, index) => (
      <div className={sectionStyles.section} key={index} aria-hidden="true">
        <Skeleton height={28} width="60%" />
        <Skeleton height={64} />
        <Skeleton height={height} />
      </div>
    ))}
  </div>
);

export default GeometrySkeleton;
