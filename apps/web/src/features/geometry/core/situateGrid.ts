import type { Draw } from '@izeetok/analysis/draw/Draw';
import type { Grid } from '@izeetok/analysis/grid/Grid';

export interface ValueSituation {
  kind: 'number' | 'star';
  value: number;
  /** Draws of the period containing the value. */
  drawCount: number;
  /** Share of the period's draws containing the value, from 0 to 1. */
  share: number;
  /** ISO date of its latest draw in the period, null when it never came out. */
  lastDate: string | null;
}

/** Past appearances of each number and star of a grid among the given draws. */
export const situateGrid = (grid: Grid, draws: Draw[]): ValueSituation[] => {
  const situate = (kind: ValueSituation['kind'], value: number): ValueSituation => {
    const dates = draws
      .filter((draw) => (kind === 'number' ? draw.numbers : draw.stars).includes(value))
      .map((draw) => draw.date);
    return {
      kind,
      value,
      drawCount: dates.length,
      share: draws.length === 0 ? 0 : dates.length / draws.length,
      lastDate: dates.reduce<string | null>((latest, date) => (latest === null || date > latest ? date : latest), null),
    };
  };

  return [
    ...grid.numbers.map((value) => situate('number', value)),
    ...grid.stars.map((value) => situate('star', value)),
  ];
};
