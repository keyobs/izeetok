import type { CurrentTestRequest } from './computeCurrentTest.ts';
import type { CurrentTest } from './currentTest.ts';

export type LaboratoryTestResponse = { ok: true; test: CurrentTest } | { ok: false; message: string };

// Runs the laboratory computation off the main thread, so the page stays
// responsive. One worker per run, terminated as soon as it answers or the run
// is aborted.
export const runLaboratoryTest = (request: CurrentTestRequest, signal: AbortSignal): Promise<CurrentTest> => {
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./laboratory.worker.ts', import.meta.url), { type: 'module' });
    const cleanup = () => {
      signal.removeEventListener('abort', onAbort);
      worker.terminate();
    };
    const onAbort = () => {
      cleanup();
      reject(new DOMException('Laboratory test cancelled', 'AbortError'));
    };
    signal.addEventListener('abort', onAbort, { once: true });
    worker.onmessage = ({ data }: MessageEvent<LaboratoryTestResponse>) => {
      cleanup();
      if (data.ok) resolve(data.test);
      else reject(new Error(data.message));
    };
    worker.onerror = (event) => {
      event.preventDefault();
      cleanup();
      reject(new Error('Impossible de calculer le test'));
    };
    worker.onmessageerror = () => {
      cleanup();
      reject(new Error('Impossible de lire le résultat du test'));
    };
    try {
      worker.postMessage(request);
    } catch (error: unknown) {
      cleanup();
      reject(error);
    }
  });
};
