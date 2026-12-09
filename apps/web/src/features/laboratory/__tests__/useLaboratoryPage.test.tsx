import { createAnalysisFetch } from '../../../testing/analysisApiFixture.ts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useLaboratoryPage } from '../useLaboratoryPage.ts';
import { CURRENT_TEST_STORAGE_KEY } from '../core/currentTest.ts';
import { computeCurrentTest } from '../core/computeCurrentTest.ts';
import type { CurrentTestRequest } from '../core/computeCurrentTest.ts';

// jsdom has no Worker: compute in-process; the real worker is exercised by the
// browser tests.
const { runLaboratoryTest } = vi.hoisted(() => ({ runLaboratoryTest: vi.fn() }));
vi.mock('../core/runLaboratoryTest.ts', () => ({ runLaboratoryTest }));

const wrapper = ({ children }: { children: ReactNode }) => {
  const queryClient = new QueryClient();
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
};

describe('useLaboratoryPage', () => {
  beforeEach(() => {
    runLaboratoryTest.mockImplementation(async (request: CurrentTestRequest) => computeCurrentTest(request));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    sessionStorage.clear();
  });

  it('runs a test, keeps it as the current test and stores it for the session', async () => {
    vi.stubGlobal('fetch', createAnalysisFetch());

    const { result } = renderHook(() => useLaboratoryPage(), { wrapper });

    await waitFor(() => expect(result.current.isHistoryLoading).toBe(false));

    act(() => {
      result.current.onRunExperiment();
    });
    expect(result.current.isRunning).toBe(true);

    await waitFor(() => expect(result.current.currentTest).not.toBeNull());
    expect(result.current.isRunning).toBe(false);
    expect(result.current.currentTest?.params.strategyName).toBe('Ma stratégie');
    expect(result.current.currentTest?.draws.length).toBeGreaterThan(0);
    expect(sessionStorage.getItem(CURRENT_TEST_STORAGE_KEY)).not.toBeNull();
  });

  it('starts without a current test when nothing is stored', () => {
    const { result } = renderHook(() => useLaboratoryPage(), { wrapper });

    expect(result.current.currentTest).toBeNull();
    expect(result.current.isDirty).toBe(true);
  });

  it('restores the stored test and pre-fills the form with its params', async () => {
    vi.stubGlobal('fetch', createAnalysisFetch());
    const first = renderHook(() => useLaboratoryPage(), { wrapper });
    await waitFor(() => expect(first.result.current.isHistoryLoading).toBe(false));
    act(() => {
      first.result.current.setStrategyName('Retardataires');
      first.result.current.onSeedChange('123');
      first.result.current.updateRule('number-frequency', { weight: '-40' });
      first.result.current.onSelectWindow(12);
    });
    act(() => {
      first.result.current.onRunExperiment();
    });
    await waitFor(() => expect(first.result.current.currentTest).not.toBeNull());
    first.unmount();

    // A reload: a fresh hook reads what the previous page stored.
    const { result } = renderHook(() => useLaboratoryPage(), { wrapper });

    expect(result.current.currentTest?.params.seed).toBe(123);
    expect(result.current.strategyName).toBe('Retardataires');
    expect(result.current.seed).toBe('123');
    expect(result.current.rulesState['number-frequency'].weight).toBe('-40');
    expect(result.current.selectedWindow).toBe(12);
    expect(result.current.isDirty).toBe(false);
  });

  it('ignores a corrupted or outdated stored test', () => {
    sessionStorage.setItem(CURRENT_TEST_STORAGE_KEY, JSON.stringify({ version: 0, anything: true }));

    const { result } = renderHook(() => useLaboratoryPage(), { wrapper });

    expect(result.current.currentTest).toBeNull();
    expect(result.current.strategyName).toBe('Ma stratégie');
  });

  it('resets the current test but keeps the form values', async () => {
    vi.stubGlobal('fetch', createAnalysisFetch());
    const { result } = renderHook(() => useLaboratoryPage(), { wrapper });
    await waitFor(() => expect(result.current.isHistoryLoading).toBe(false));
    act(() => {
      result.current.onSeedChange('77');
    });
    act(() => {
      result.current.onRunExperiment();
    });
    await waitFor(() => expect(result.current.currentTest).not.toBeNull());

    act(() => {
      result.current.onResetTest();
    });

    expect(result.current.currentTest).toBeNull();
    expect(sessionStorage.getItem(CURRENT_TEST_STORAGE_KEY)).toBeNull();
    expect(result.current.isDirty).toBe(true);
    expect(result.current.seed).toBe('77');
  });

  it('selects a single temporal window, 3 years by default, and computes the test percentage', () => {
    const { result } = renderHook(() => useLaboratoryPage(), { wrapper });

    expect(result.current.testPercent).toBe(15);
    expect(result.current.selectedWindow).toBe(3);

    act(() => {
      result.current.onSelectWindow(12);
    });

    expect(result.current.selectedWindow).toBe(12);
  });

  it('mirrors raw text verbatim while typing, including interim states like a lone "-"', () => {
    const { result } = renderHook(() => useLaboratoryPage(), { wrapper });

    // A controlled input must always show exactly what was typed, or React
    // resyncs the DOM to the stale value on the next keystroke and the "-"
    // (the first character of any negative weight) gets wiped out.
    act(() => {
      result.current.updateRule('number-frequency', { weight: '-' });
    });
    expect(result.current.rulesState['number-frequency'].weight).toBe('-');

    act(() => {
      result.current.onSeedChange('10000000000000000000');
    });
    expect(result.current.seed).toBe('10000000000000000000');
  });

  it('clamps every bound to its real domain only when the experiment actually runs', async () => {
    vi.stubGlobal('fetch', createAnalysisFetch());
    const { result } = renderHook(() => useLaboratoryPage(), { wrapper });
    await waitFor(() => expect(result.current.isHistoryLoading).toBe(false));

    act(() => {
      result.current.onSeedChange('10000000000000000000');
      result.current.onTrainPercentChange('-5');
      result.current.onValidationPercentChange('500');
      result.current.onMonteCarloSampleCountChange('10000000000000000000');
      result.current.updateRule('number-frequency', { weight: '10000000000000000000' });
      result.current.updateRule('sum-range', { min: '1', max: '100000', enabled: true });
      result.current.updateRule('parity-target', { oddCount: '9', enabled: true });
    });

    act(() => {
      result.current.onRunExperiment();
    });

    expect(result.current.seed).toBe('999999');
    expect(result.current.trainPercent).toBe('0');
    expect(result.current.validationPercent).toBe('100');
    expect(result.current.monteCarloSampleCount).toBe('2000');
    expect(result.current.rulesState['number-frequency'].weight).toBe('100');
    expect(result.current.rulesState['sum-range']).toMatchObject({ min: '15', max: '240' });
    expect(result.current.rulesState['parity-target'].oddCount).toBe('5');
    await waitFor(() => expect(result.current.currentTest?.params.seed).toBe(999999));
  });

  it('marks the test as dirty until it runs, then again on any setting change but the name', async () => {
    vi.stubGlobal('fetch', createAnalysisFetch());
    const { result } = renderHook(() => useLaboratoryPage(), { wrapper });
    await waitFor(() => expect(result.current.isHistoryLoading).toBe(false));
    // Keep each of the runs below cheap.
    act(() => {
      result.current.onMonteCarloSampleCountChange('1');
    });

    expect(result.current.isDirty).toBe(true);

    act(() => {
      result.current.onRunExperiment();
    });
    expect(result.current.isDirty).toBe(false);
    await waitFor(() => expect(result.current.isRunning).toBe(false));

    act(() => {
      result.current.setStrategyName('Autre nom');
    });
    expect(result.current.isDirty).toBe(false);

    const changes: (() => void)[] = [
      () => result.current.onSeedChange('7'),
      () => result.current.onRollSeed(),
      () => result.current.updateRule('above-31', { enabled: true }),
      () => result.current.onSelectWindow(12),
      () => result.current.onTrainPercentChange('60'),
      () => result.current.onValidationPercentChange('20'),
      () => result.current.onMonteCarloSampleCountChange('2'),
    ];
    for (const change of changes) {
      act(() => {
        result.current.onRunExperiment();
      });
      expect(result.current.isDirty).toBe(false);
      await waitFor(() => expect(result.current.isRunning).toBe(false));
      act(change);
      expect(result.current.isDirty).toBe(true);
    }
  });

  it('reports a failed run and lets it run again', async () => {
    vi.stubGlobal('fetch', createAnalysisFetch());
    runLaboratoryTest.mockRejectedValueOnce(new Error('Impossible de calculer le test'));
    const { result } = renderHook(() => useLaboratoryPage(), { wrapper });
    await waitFor(() => expect(result.current.isHistoryLoading).toBe(false));

    act(() => {
      result.current.onRunExperiment();
    });

    await waitFor(() => expect(result.current.runError).toBe('Impossible de calculer le test'));
    expect(result.current.isRunning).toBe(false);
    expect(result.current.isDirty).toBe(true);
    expect(result.current.currentTest).toBeNull();

    act(() => {
      result.current.onRunExperiment();
    });
    expect(result.current.runError).toBeNull();
    await waitFor(() => expect(result.current.currentTest).not.toBeNull());
  });

  it('marks the result dirty when a setting changes while the test computes', async () => {
    vi.stubGlobal('fetch', createAnalysisFetch());
    const { result } = renderHook(() => useLaboratoryPage(), { wrapper });
    await waitFor(() => expect(result.current.isHistoryLoading).toBe(false));

    act(() => {
      result.current.onRunExperiment();
      result.current.onSeedChange('7');
    });

    await waitFor(() => expect(result.current.currentTest).not.toBeNull());
    expect(result.current.currentTest?.params.seed).toBe(42);
    expect(result.current.isDirty).toBe(true);
  });

  it('cancels the run in progress on reset', async () => {
    vi.stubGlobal('fetch', createAnalysisFetch());
    let signal: AbortSignal | undefined;
    runLaboratoryTest.mockImplementationOnce((_request: CurrentTestRequest, runSignal: AbortSignal) => {
      signal = runSignal;
      return new Promise(() => {});
    });
    const { result } = renderHook(() => useLaboratoryPage(), { wrapper });
    await waitFor(() => expect(result.current.isHistoryLoading).toBe(false));

    act(() => {
      result.current.onRunExperiment();
    });
    act(() => {
      result.current.onResetTest();
    });

    expect(signal?.aborted).toBe(true);
    expect(result.current.isRunning).toBe(false);
  });

  it('rolls a seed within bounds', () => {
    const { result } = renderHook(() => useLaboratoryPage(), { wrapper });

    act(() => {
      result.current.onRollSeed();
    });

    const seed = Number(result.current.seed);
    expect(Number.isInteger(seed)).toBe(true);
    expect(seed).toBeGreaterThanOrEqual(0);
    expect(seed).toBeLessThanOrEqual(999999);
  });
});
