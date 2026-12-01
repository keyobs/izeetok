import Skeleton from '../../components/skeleton/Skeleton.tsx';
import styles from './DiscoveryPage.module.scss';

interface DiscoverySkeletonProps {
  showHeading?: boolean;
}

const DiscoverySkeleton = ({ showHeading = false }: DiscoverySkeletonProps) => (
  <div className={styles.page} aria-busy="true" role="status" aria-label="Chargement de Discovery" data-testid="discovery-skeleton">
    {showHeading && <><h1>Discovery Engine</h1><Skeleton height={60} /></>}
    {[240, 420, 200].map((height, index) => (
      <div className={styles.section} key={index} aria-hidden="true">
        <Skeleton height={28} width="60%" />
        <Skeleton height={height} />
      </div>
    ))}
  </div>
);

export default DiscoverySkeleton;
