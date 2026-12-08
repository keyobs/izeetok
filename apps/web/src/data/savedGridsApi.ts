import { z } from 'zod';
import type { Grid } from '@izeetok/analysis/grid/Grid';
import { parseGrid } from '@izeetok/analysis/grid/Grid';
import { gridKey } from '@izeetok/analysis/grid/gridKey';
import type { AuthContextValue } from '../features/auth/AuthContext.ts';

const savedGridSchema = z.object({
  id: z.string().uuid(), name: z.string().nullable(),
  numbers: z.array(z.number()), stars: z.array(z.number()),
  isFavorite: z.boolean(), isPlayed: z.boolean(),
  createdAt: z.iso.datetime(), updatedAt: z.iso.datetime(),
}).transform((item) => ({ ...item, ...parseGrid(item) }));
const pageSchema = z.object({ items: z.array(savedGridSchema), hasMore: z.boolean() });
const lookupSchema = z.object({ item: savedGridSchema.nullable() });
export type SavedGrid = z.infer<typeof savedGridSchema>;
export type SavedGridsPage = z.infer<typeof pageSchema>;
export interface SavedGridUpdate extends Grid { name: string | null; isFavorite: boolean; isPlayed: boolean }
export type SavedGridPatch = Partial<SavedGridUpdate>;
type ApiFetch = AuthContextValue['apiFetch'];

export const findSavedGrid = async (apiFetch: ApiFetch, grid: Grid, signal: AbortSignal): Promise<SavedGrid | null> => {
  const response = await apiFetch('/users/me/grids/lookup', {
    method: 'POST', signal, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(parseGrid(grid)),
  });
  if (!response.ok) throw new Error('Impossible de vérifier si cette grille est enregistrée.');
  const raw: unknown = await response.json();
  const { item } = lookupSchema.parse(raw);
  if (item && gridKey(item) !== gridKey(grid)) throw new Error('La grille reçue ne correspond pas à la saisie.');
  return item;
};
export const deleteSavedGrid = async (apiFetch: ApiFetch, id: string): Promise<void> => {
  const response = await apiFetch(`/users/me/grids/${id}`, { method: 'DELETE' });
  if (!response.ok && response.status !== 404) throw new Error('La grille n’a pas pu être retirée. Veuillez réessayer.');
};

export const loadSavedGrids = async (apiFetch: ApiFetch, offset: number, signal: AbortSignal, favoritesOnly = false): Promise<SavedGridsPage> => {
  const response = await apiFetch(`/users/me/grids?limit=20&offset=${offset}${favoritesOnly ? '&isFavorite=true' : ''}`, { signal });
  if (!response.ok) throw new Error('Impossible de charger vos grilles enregistrées.');
  const raw: unknown = await response.json();
  return pageSchema.parse(raw);
};
export const createSavedGrid = async (apiFetch: ApiFetch, grid: Grid): Promise<SavedGrid> => {
  const response = await apiFetch('/users/me/grids', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(parseGrid(grid)),
  });
  if (!response.ok) {
    if (response.status === 409) {
      const error: unknown = await response.json();
      if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'GRID_LIMIT_REACHED') {
        throw new Error('Vous avez atteint la limite de 50 grilles enregistrées. Retirez une grille pour en ajouter une nouvelle.');
      }
    }
    throw new Error('La grille n’a pas pu être enregistrée. Veuillez réessayer.');
  }
  const raw: unknown = await response.json();
  return savedGridSchema.parse(raw);
};
export const updateSavedGrid = async (apiFetch: ApiFetch, id: string, input: SavedGridPatch): Promise<SavedGrid> => {
  const response = await apiFetch(`/users/me/grids/${id}`, {
    method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input),
  });
  if (!response.ok) throw new Error(response.status === 404 ? 'Cette grille n’est plus disponible. Rechargez la liste.'
    : 'Les modifications n’ont pas pu être enregistrées. Veuillez réessayer.');
  const raw: unknown = await response.json();
  const saved = savedGridSchema.parse(raw);
  if (saved.id !== id) throw new Error('La réponse ne correspond pas à la grille modifiée.');
  return saved;
};
