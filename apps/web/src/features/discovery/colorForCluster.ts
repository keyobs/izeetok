const CLUSTER_COLORS = ['#7dd3fc', '#fbbf6b', '#b9a3fb', '#5fe0b5', '#f2707d', '#93c5fd', '#fcd34d', '#c4b5fd'];

export const colorForCluster = (clusterId: string): string => {
  const index = Number(clusterId) % CLUSTER_COLORS.length;
  return CLUSTER_COLORS[index];
};
