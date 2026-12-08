import { useState } from 'react';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SavedGrid, SavedGridInput } from './savedGrids.ts';
import { parseSavedGrid, savedGridPageSchema } from './savedGrids.ts';
import { useAuth } from '../auth/AuthContext.ts';

export const useMyGridsPage = () => {
  const { user, apiFetch, isSigningOut } = useAuth();
  const client = useQueryClient();
  const [editor, setEditor] = useState<SavedGrid | 'new' | null>(null);
  const queryKey = ['saved-grids', user?.id];
  const query = useInfiniteQuery({
    queryKey, initialPageParam: 0,
    queryFn: async ({ pageParam, signal }) => {
      const response = await apiFetch(`/users/me/grids?limit=20&offset=${pageParam}`, { signal });
      if (!response.ok) throw new Error('Impossible de charger vos grilles.');
      return savedGridPageSchema.parse(await response.json());
    },
    getNextPageParam: (last, pages) => last.hasMore ? pages.reduce((count, page) => count + page.items.length, 0) : undefined,
    enabled: !!user && !isSigningOut, retry: false,
  });
  const mutation = useMutation({
    mutationFn: async ({ id, input }: { id?: string; input: SavedGridInput }) => {
      const response = await apiFetch(id ? `/users/me/grids/${id}` : '/users/me/grids', {
        method: id ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input),
      });
      if (!response.ok) throw new Error(response.status === 404 ? 'Cette grille n’est plus disponible.' : 'La grille n’a pas pu être enregistrée. Veuillez réessayer.');
      return parseSavedGrid(await response.json());
    },
    onSuccess: async () => { setEditor(null); await client.invalidateQueries({ queryKey }); },
    retry: false,
  });
  return {
    items: query.data?.pages.flatMap((page) => page.items) ?? [],
    isLoading: query.isPending, isError: query.isError, retry: () => { void query.refetch(); },
    hasMore: query.hasNextPage, loadingMore: query.isFetchingNextPage, loadMore: () => { void query.fetchNextPage(); },
    editor, edit: (grid: SavedGrid | 'new' | null) => { mutation.reset(); setEditor(grid); },
    pending: mutation.isPending, error: mutation.error?.message,
    save: (input: SavedGridInput) => { if (!mutation.isPending && !isSigningOut) mutation.mutate({ id: editor && editor !== 'new' ? editor.id : undefined, input }); },
  };
};
export type MyGridsModel = ReturnType<typeof useMyGridsPage>;
