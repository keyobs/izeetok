import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DiscoveryResponse } from './runDiscovery.ts';
import { runDiscovery } from './runDiscovery.ts';

class WorkerStub {
  static instances: WorkerStub[] = [];
  onmessage: ((event: MessageEvent<DiscoveryResponse>) => void) | null = null;
  onerror: ((event: ErrorEvent) => void) | null = null;
  onmessageerror: (() => void) | null = null;
  terminate = vi.fn();
  postMessage = vi.fn();
  constructor() { WorkerStub.instances.push(this); }
}

const request = { draws: [], vectors: [], config: { kCandidates: [2], neighborCount: 1, bootstrapIterations: 1, seed: 42 } };
afterEach(() => { WorkerStub.instances = []; vi.unstubAllGlobals(); });

describe('runDiscovery', () => {
  it('terminates the worker and exposes calculation failures so callers can retry', async () => {
    vi.stubGlobal('Worker', WorkerStub);
    const promise = runDiscovery(request, new AbortController().signal);
    const worker = WorkerStub.instances[0];
    expect(worker.postMessage).toHaveBeenCalledWith(request);
    worker.onmessage?.(new MessageEvent('message', { data: { ok: false, message: 'PCA failed' } }));
    await expect(promise).rejects.toThrow('PCA failed');
    expect(worker.terminate).toHaveBeenCalledOnce();
    const retry = runDiscovery(request, new AbortController().signal);
    WorkerStub.instances[1].onerror?.(new ErrorEvent('error', { cancelable: true }));
    await expect(retry).rejects.toThrow('Impossible de calculer Discovery');
    expect(WorkerStub.instances[1].terminate).toHaveBeenCalledOnce();
  });

  it('aborts pending calculations and does not start a worker with an aborted signal', async () => {
    vi.stubGlobal('Worker', WorkerStub);
    const controller = new AbortController();
    const promise = runDiscovery(request, controller.signal);
    controller.abort();
    await expect(promise).rejects.toMatchObject({ name: 'AbortError' });
    expect(WorkerStub.instances[0].terminate).toHaveBeenCalledOnce();
    expect(() => runDiscovery(request, controller.signal)).toThrow();
    expect(WorkerStub.instances).toHaveLength(1);
  });
});
