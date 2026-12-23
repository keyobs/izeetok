import { computeCurrentTest } from './computeCurrentTest.ts';
import type { CurrentTestRequest } from './computeCurrentTest.ts';
import type { LaboratoryTestResponse } from './runLaboratoryTest.ts';

self.onmessage = ({ data }: MessageEvent<CurrentTestRequest>) => {
  let response: LaboratoryTestResponse;
  try {
    response = { ok: true, test: computeCurrentTest(data) };
  } catch (error: unknown) {
    response = { ok: false, message: error instanceof Error ? error.message : 'Laboratory test failed' };
  }
  self.postMessage(response);
};
