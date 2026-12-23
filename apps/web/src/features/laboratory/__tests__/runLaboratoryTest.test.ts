import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CurrentTestRequest } from '../core/computeCurrentTest.ts';
import type { LaboratoryTestResponse } from '../core/runLaboratoryTest.ts';
import { runLaboratoryTest } from '../core/runLaboratoryTest.ts';
import { DEFAULT_RULES_STATE } from '../core/strategyFormRules.ts';

class WorkerStub {
  static instances: WorkerStub[] = [];
  onmessage: ((event: MessageEvent<LaboratoryTestResponse>) => void) | null = null;
  onerror: ((event: ErrorEvent) => void) | null = null;
  onmessageerror: (() => void) | null = null;
  terminate = vi.fn();
  postMessage = vi.fn();
  constructor() { WorkerStub.instances.push(this); }
}

const request: CurrentTestRequest = {
  strategy: { id: 's', name: 'Ma stratégie', rules: [], seed: 42 },
  draws: [],
  params: {
    strategyName: 'Ma stratégie',
    seed: 42,
    rulesState: DEFAULT_RULES_STATE,
    trainPercent: 70,
    validationPercent: 15,
    windows: [3],
    monteCarloSampleCount: 10,
  },
};

afterEach(() => { WorkerStub.instances = []; vi.unstubAllGlobals(); });

describe('runLaboratoryTest', () => {
  it('terminates the worker and exposes calculation failures so callers can retry', async () => {
    vi.stubGlobal('Worker', WorkerStub);
    const promise = runLaboratoryTest(request, new AbortController().signal);
    const worker = WorkerStub.instances[0];
    expect(worker.postMessage).toHaveBeenCalledWith(request);
    worker.onmessage?.(new MessageEvent('message', { data: { ok: false, message: 'Backtest failed' } }));
    await expect(promise).rejects.toThrow('Backtest failed');
    expect(worker.terminate).toHaveBeenCalledOnce();

    const retry = runLaboratoryTest(request, new AbortController().signal);
    WorkerStub.instances[1].onerror?.(new ErrorEvent('error', { cancelable: true }));
    await expect(retry).rejects.toThrow('Impossible de calculer le test');
    expect(WorkerStub.instances[1].terminate).toHaveBeenCalledOnce();
  });

  it('aborts a pending run and does not start a worker with an aborted signal', async () => {
    vi.stubGlobal('Worker', WorkerStub);
    const controller = new AbortController();
    const promise = runLaboratoryTest(request, controller.signal);
    controller.abort();
    await expect(promise).rejects.toMatchObject({ name: 'AbortError' });
    expect(WorkerStub.instances[0].terminate).toHaveBeenCalledOnce();
    expect(() => runLaboratoryTest(request, controller.signal)).toThrow();
    expect(WorkerStub.instances).toHaveLength(1);
  });
});
