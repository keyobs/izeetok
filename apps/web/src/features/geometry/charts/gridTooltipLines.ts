import type { Grid } from '@izeetok/analysis/grid/Grid';

export const gridTooltipLines = ({ grid }: { grid: Grid }) => [
  `Numéros : ${grid.numbers.join(' · ')}`,
  `Étoiles : ${grid.stars.join(' · ')}`,
];
