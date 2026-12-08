import { useRef, useState } from 'react';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { InfiniteData } from '@tanstack/react-query';
import type { Grid } from '@izeetok/analysis/grid/Grid';
import type { SavedGridUpdate, SavedGridsPage } from '../../data/savedGridsApi.ts';
import { createSavedGrid, loadSavedGrids, updateSavedGrid } from '../../data/savedGridsApi.ts';
import { useAuth } from '../auth/AuthContext.ts';

export const useMyGridsPage = () => {
  const { user, apiFetch, isSigningOut } = useAuth();
  const client = useQueryClient();
  const queryKey = ['saved-grids', user?.id];
  const [formKey, setFormKey] = useState(0);
  const creating = useRef(false);
  const query = useInfiniteQuery({
    queryKey, initialPageParam: 0,
    queryFn: ({ pageParam, signal }) => loadSavedGrids(apiFetch, pageParam, signal),
    getNextPageParam: (last, pages) => last.hasMore ? pages.reduce((offset, page) => offset + page.items.length, 0) : undefined,
    enabled: !!user && !isSigningOut, retry: false,
  });
  const mutation = useMutation({
    mutationFn: ({ id, input }: { id: string; input: SavedGridUpdate }) => updateSavedGrid(apiFetch, id, input),
    onSuccess: async (saved) => {
      client.setQueryData<InfiniteData<SavedGridsPage>>(queryKey, (previous) => previous ? {
        ...previous, pages: previous.pages.map((page) => ({ ...page, items: page.items.map((item) => item.id === saved.id ? saved : item) })),
      } : previous);
      await client.invalidateQueries({ queryKey: ['saved-grid-membership', user?.id] });
    },
    retry: false,
  });
  const creation = useMutation({
    mutationFn: (grid: Grid) => createSavedGrid(apiFetch, grid),
    onSuccess: async (saved) => {
      await client.cancelQueries({ queryKey });
      // Start again from the first page: insertion shifts subsequent offsets.
      client.setQueryData<InfiniteData<SavedGridsPage>>(queryKey, (previous) => {
        const first = previous?.pages[0];
        const items = [saved, ...(first?.items ?? []).filter((item) => item.id !== saved.id)];
        return { pages: [{ items: items.slice(0, 20), hasMore: !first || first.hasMore || items.length > 20 }], pageParams: [0] };
      });
      setFormKey((key) => key + 1);
      await client.invalidateQueries({ queryKey });
      await client.invalidateQueries({ queryKey: ['saved-grid-membership', user?.id] });
    },
    onSettled: () => { creating.current = false; },
    retry: false,
  });
  return {
    items: query.data?.pages.flatMap((page) => page.items) ?? [],
    isLoading: query.isPending, isError: query.isError, retry: () => { void query.refetch(); },
    hasMore: query.hasNextPage, loadingMore: query.isFetchingNextPage,
    loadMore: () => { if (!query.isFetchingNextPage) void query.fetchNextPage(); },
    busy: mutation.isPending || creation.isPending || isSigningOut,
    formKey, creating: creation.isPending, createError: creation.error?.message,
    created: creation.isSuccess,
    create: (grid: Grid) => {
      if (creating.current || mutation.isPending || isSigningOut) return;
      creating.current = true;
      creation.mutate(grid);
    },
    save: async (id: string, input: SavedGridUpdate) => { await mutation.mutateAsync({ id, input }); },
  };
};
export type MyGridsPageModel = ReturnType<typeof useMyGridsPage>;
