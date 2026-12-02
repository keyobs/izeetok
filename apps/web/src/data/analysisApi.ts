import type { Grid } from '@izeetok/analysis/grid/Grid';
import { parseGrid } from '@izeetok/analysis/grid/Grid';
import { gridKey } from '@izeetok/analysis/grid/gridKey';
import { EVALUATION_VERSION } from '@izeetok/analysis/grid/GridEvaluation';
import { evaluationResponseSchema, historySchema } from '@izeetok/analysis/contracts';
import { createDrawDataset } from './createDrawDataset.ts';

const baseUrl = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');
export class HistoryChangedError extends Error {}

export const loadOfficialHistory = async (signal: AbortSignal) => {
  const response = await fetch(`${baseUrl}/analysis/history`, { signal, credentials: 'omit' });
  if (!response.ok) throw new Error('Impossible de charger l’historique officiel');
  const raw: unknown = await response.json();
  const history = historySchema.parse(raw);
  return createDrawDataset(history.draws, history.revision);
};

export const loadGridEvaluation = async (input: Grid, historyRevision: string, signal: AbortSignal) => {
  const grid = parseGrid(input);
  const response = await fetch(`${baseUrl}/analysis/evaluations`, {
    method: 'POST', credentials: 'omit', signal,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...grid, historyRevision }),
  });
  if (response.status === 409) throw new HistoryChangedError('L’historique officiel a changé');
  if (!response.ok) throw new Error('Impossible de calculer cette grille');
  const raw: unknown = await response.json();
  const evaluated = evaluationResponseSchema.parse(raw);
  if (evaluated.historyRevision !== historyRevision || evaluated.gridKey !== gridKey(grid)
    || evaluated.algorithmVersion !== EVALUATION_VERSION) {
    throw new Error('Réponse d’analyse incohérente');
  }
  return evaluated.result;
};
