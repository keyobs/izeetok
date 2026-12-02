import { createAnalysisFetch } from '../testing/analysisApiFixture.ts';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const wrapper = ({ children }: { children: ReactNode }) => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
};

describe('useDraws', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('loads the draws once the official-history request resolves', async () => {
    vi.stubGlobal('fetch', createAnalysisFetch());
    const { useDraws } = await import('./useDraws.ts');

    const { result } = renderHook(() => useDraws(), { wrapper });

    expect(result.current.isLoading).toBe(true);
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.draws.length).toBeGreaterThan(0);
    expect(result.current.isError).toBe(false);
  });

  it('reports isError when the official-history request fails, and refetch retries it', async () => {
    const fetchSpy = vi
      .fn()
      .mockResolvedValueOnce(new Response('', { status: 404 }))
      .mockImplementationOnce(createAnalysisFetch());
    vi.stubGlobal('fetch', fetchSpy);
    const { useDraws } = await import('./useDraws.ts');

    const { result } = renderHook(() => useDraws(), { wrapper });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.draws).toEqual([]);

    act(() => {
      result.current.refetch();
    });

    await waitFor(() => expect(result.current.isError).toBe(false));
    expect(result.current.draws.length).toBeGreaterThan(0);
  });
});
