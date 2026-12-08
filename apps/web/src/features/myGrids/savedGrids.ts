import { z } from 'zod';
import type { Grid } from '@izeetok/analysis/grid/Grid';
import { gridSchema } from '@izeetok/analysis/grid/Grid';

const savedGridSchema = z.object({
  id: z.string().uuid(), name: z.string().nullable(), numbers: z.array(z.number()), stars: z.array(z.number()),
  isFavorite: z.boolean(), isPlayed: z.boolean(), createdAt: z.string(), updatedAt: z.string(),
}).transform((item) => ({ ...item, ...gridSchema.parse(item) }));
export const savedGridPageSchema = z.object({ items: z.array(savedGridSchema), hasMore: z.boolean() });
export const parseSavedGrid = (value: unknown) => savedGridSchema.parse(value);
export type SavedGrid = z.infer<typeof savedGridSchema>;
export interface SavedGridInput extends Grid { name: string | null; isFavorite: boolean; isPlayed: boolean }
