import { useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Grid } from '@izeetok/analysis/grid/Grid';
import { gridKey } from '@izeetok/analysis/grid/gridKey';
import { createSavedGrid, deleteSavedGrid, findSavedGrid } from '../../data/savedGridsApi.ts';
import { useAuth } from '../auth/AuthContext.ts';
import { SessionChangedError, SessionExpiredError } from '../auth/authClient.ts';

export const useGridCollectionToggle = (grid: Grid | null, disabled: boolean) => {
  const { user, apiFetch, isLoading, isSigningOut } = useAuth();
  const client = useQueryClient();
  const key = gridKey(grid);
  const pending = useRef(false);
  const lookup = useQuery({
    queryKey: ['saved-grid-membership', user?.id, key],
    queryFn: ({ signal }) => {
      if (!grid) throw new Error('A valid grid is required');
      return findSavedGrid(apiFetch, grid, signal);
    },
    enabled: !!user && !!grid && !isSigningOut,
    retry: false,
  });
  const mutation = useMutation({
    mutationFn: async ({ input, id }: { input: Grid; id?: string }) => {
      if (id) await deleteSavedGrid(apiFetch, id);
      else await createSavedGrid(apiFetch, input);
    },
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ['saved-grid-membership', user?.id] }),
        client.invalidateQueries({ queryKey: ['saved-grids', user?.id] }),
      ]);
    },
    onSettled: () => { pending.current = false; },
    retry: false,
  });
  const cause = lookup.error ?? (gridKey(mutation.variables?.input ?? null) === key ? mutation.error : null);
  const error = cause && !(cause instanceof SessionChangedError || cause instanceof SessionExpiredError) ? cause.message : null;
  const saved = lookup.data ?? null;
  const busy = mutation.isPending || (!!user && !!grid && lookup.isPending);
  const label = isLoading ? 'Vérification de la session…' : !user ? 'Connectez-vous pour enregistrer cette grille'
    : !grid ? 'Complétez la grille pour l’enregistrer' : busy ? 'Mise à jour de Mes grilles…'
    : lookup.isError ? 'Réessayer la vérification de Mes grilles'
    : saved ? 'Retirer cette grille de Mes grilles' : 'Ajouter cette grille à Mes grilles';
  return {
    saved: !!saved, busy, error, label,
    disabled: disabled || isLoading || !user || !grid || busy || isSigningOut,
    toggle: () => {
      if (disabled || pending.current || isLoading || !user || !grid || busy || isSigningOut) return;
      if (lookup.isError) { void lookup.refetch(); return; }
      pending.current = true;
      mutation.mutate({ input: grid, id: saved?.id });
    },
  };
};
