import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useMinimumDuration } from './useMinimumDuration.ts';

describe('useMinimumDuration', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('stays true for the minimum duration after a short activation', () => {
    const { result, rerender } = renderHook(({ active }) => useMinimumDuration(active, 2000), {
      initialProps: { active: false },
    });
    expect(result.current).toBe(false);

    rerender({ active: true });
    act(() => vi.advanceTimersByTime(300));
    rerender({ active: false });
    expect(result.current).toBe(true);

    act(() => vi.advanceTimersByTime(1699));
    expect(result.current).toBe(true);
    act(() => vi.advanceTimersByTime(1));
    expect(result.current).toBe(false);
  });

  it('follows an activation longer than the minimum', () => {
    const { result, rerender } = renderHook(({ active }) => useMinimumDuration(active, 2000), {
      initialProps: { active: false },
    });

    rerender({ active: true });
    act(() => vi.advanceTimersByTime(3000));
    expect(result.current).toBe(true);
    rerender({ active: false });
    expect(result.current).toBe(false);
  });

  it('restarts the minimum on a new activation', () => {
    const { result, rerender } = renderHook(({ active }) => useMinimumDuration(active, 2000), {
      initialProps: { active: false },
    });

    rerender({ active: true });
    rerender({ active: false });
    act(() => vi.advanceTimersByTime(1500));
    rerender({ active: true });
    rerender({ active: false });
    act(() => vi.advanceTimersByTime(1500));
    expect(result.current).toBe(true);
    act(() => vi.advanceTimersByTime(500));
    expect(result.current).toBe(false);
  });
});
