import styles from './Skeleton.module.scss';

interface SkeletonProps {
  height: number;
  width?: string;
}

const Skeleton = ({ height, width = '100%' }: SkeletonProps) => (
  <div className={styles.block} style={{ height, width }} aria-hidden="true" />
);

export default Skeleton;
