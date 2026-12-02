import { z } from 'zod';
import { gridSchema } from './grid/Grid.ts';
import type { Draw } from './draw/Draw.ts';
import type { GeometryDescriptor } from './geometry/GeometryDescriptor.ts';
import type { EvaluationScores } from './scoring/evaluateGrid.ts';
import type { GridEvaluation } from './grid/GridEvaluation.ts';

export const drawSchema: z.ZodType<Draw> = z.object({
  id: z.string().min(1), date: z.iso.date(),
  numbers: z.tuple([z.number(), z.number(), z.number(), z.number(), z.number()]),
  stars: z.tuple([z.number(), z.number()]),
  source: z.enum(['fdj-csv', 'api', 'manual']),
  jackpot: z.number().optional(),
}).superRefine((draw, context) => {
  const parsed = gridSchema.safeParse(draw);
  if (!parsed.success) context.addIssue({ code: 'custom', message: 'Invalid draw grid' });
  else if (JSON.stringify(parsed.data.numbers) !== JSON.stringify(draw.numbers)
    || JSON.stringify(parsed.data.stars) !== JSON.stringify(draw.stars)) {
    context.addIssue({ code: 'custom', message: 'Draw values must be sorted' });
  }
});
const number = z.number().finite();
const score = z.object({ value: number.min(0).max(100), factors: z.array(z.object({ label: z.string(), value: number })) });
export const scoresSchema: z.ZodType<EvaluationScores> = z.object({ structure: score, originality: score, temporal: score, confidence: score });
export const descriptorSchema: z.ZodType<GeometryDescriptor> = z.object({
  grid: gridSchema,
  features: z.object({ values: z.record(z.string(), number) }),
  decadeBuckets: z.tuple([number, number, number, number, number]),
  gaps: z.tuple([number, number, number, number]),
  sum: number, range: number, oddCount: number, evenCount: number, clusterSizeMax: number,
});
export const evaluationSchema: z.ZodType<GridEvaluation> = z.object({
  scores: scoresSchema,
  reading: z.enum(['classique', 'interessante', 'atypique', 'tres-atypique']),
  exactMatch: drawSchema.nullable(), numbersOnlyMatches: z.array(drawSchema),
  variations: z.array(z.object({ kind: z.enum(['structurally-common', 'balanced', 'anti-share']), grid: gridSchema, scores: scoresSchema })),
  descriptor: descriptorSchema,
  neighbors: z.array(z.object({ item: drawSchema, descriptor: descriptorSchema, distance: number.nonnegative() })),
});
export const historySchema = z.object({ revision: z.string().regex(/^[a-f0-9]{64}$/), draws: z.array(drawSchema) });
export const evaluationResponseSchema = z.object({
  gridKey: z.string(), historyRevision: z.string().regex(/^[a-f0-9]{64}$/), algorithmVersion: z.string(), result: evaluationSchema,
});
export const jsonObjectSchema = z.json().transform((value) => {
  if (value === null) throw new Error('JSON value must not be null');
  return value;
});
