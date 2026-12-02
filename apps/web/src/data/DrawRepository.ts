import type { Draw } from '@izeetok/analysis/draw/Draw';

export interface DrawRepository {
  getLatest(limit: number): Promise<Draw[]>;
  getAll(): Promise<Draw[]>;
  getByDate(date: string): Promise<Draw | null>;
}
