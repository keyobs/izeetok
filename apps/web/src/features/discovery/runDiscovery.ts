import type { Draw } from '../../analysis/draw/Draw.ts';
import type { FeatureVector } from '../../analysis/features/FeatureExtractor.ts';
import type { DiscoveryConfig, DiscoveryResult } from './discoverStructure.ts';

export interface DiscoveryRequest {
  draws: Draw[];
  vectors: FeatureVector[];
  config: DiscoveryConfig;
}

export type DiscoveryResponse = { ok: true; result: DiscoveryResult } | { ok: false; message: string };

export const runDiscovery = (request: DiscoveryRequest, signal: AbortSignal): Promise<DiscoveryResult> => {
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./discovery.worker.ts', import.meta.url), { type: 'module' });
    const cleanup = () => {
      signal.removeEventListener('abort', onAbort);
      worker.terminate();
    };
    const onAbort = () => {
      cleanup();
      reject(new DOMException('Discovery cancelled', 'AbortError'));
    };
    signal.addEventListener('abort', onAbort, { once: true });
    worker.onmessage = ({ data }: MessageEvent<DiscoveryResponse>) => {
      cleanup();
      if (data.ok) resolve(data.result);
      else reject(new Error(data.message));
    };
    worker.onerror = (event) => {
      event.preventDefault();
      cleanup();
      reject(new Error('Impossible de calculer Discovery'));
    };
    worker.onmessageerror = () => {
      cleanup();
      reject(new Error('Impossible de lire le résultat Discovery'));
    };
    try {
      worker.postMessage(request);
    } catch (error: unknown) {
      cleanup();
      reject(error);
    }
  });
};
