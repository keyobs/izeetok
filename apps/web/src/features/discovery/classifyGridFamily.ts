import type { Grid } from '@izeetok/analysis/grid/Grid';
import { parseGrid } from '@izeetok/analysis/grid/Grid';
import { extractFeatures } from '@izeetok/analysis/features/FeatureExtractor';
import type { DiscoveryResult, Family } from './discoverStructure.ts';
import { applyNormalization } from '../../analysis/discovery/normalizeFeatures.ts';

export const classifyGridFamily = (grid: Grid, discovery: DiscoveryResult): Family | null => {
  const [normalized] = applyNormalization([extractFeatures(parseGrid(grid))], discovery.normalization);
  // Project only the new grid; historical SpatialEmbeddings remain the reference.
  const coordinates = [0, 0, 0];
  discovery.pca.featureContributions.forEach(({ feature, pc1, pc2, pc3 }) => {
    const index = discovery.normalization.featureKeys.indexOf(feature);
    if (index < 0) return;
    coordinates[0] += normalized[index] * pc1;
    coordinates[1] += normalized[index] * pc2;
    coordinates[2] += normalized[index] * pc3;
  });

  const centroids = new Map<string, { sum: number[]; count: number }>();
  for (const { clusterId, coordinates: point } of discovery.embeddings) {
    if (clusterId === undefined) continue;
    const centroid = centroids.get(clusterId) ?? { sum: [0, 0, 0], count: 0 };
    centroid.sum[0] += point.x;
    centroid.sum[1] += point.y;
    centroid.sum[2] += point.z;
    centroid.count += 1;
    centroids.set(clusterId, centroid);
  }

  let closest: Family | null = null;
  let minimumDistance = Infinity;
  for (const family of discovery.families) {
    const centroid = centroids.get(String(family.clusterId));
    if (!centroid) continue;
    const distance = coordinates.reduce((sum, value, axis) =>
      sum + (value - centroid.sum[axis] / centroid.count) ** 2, 0);
    if (distance < minimumDistance) {
      closest = family;
      minimumDistance = distance;
    }
  }
  return closest;
};
