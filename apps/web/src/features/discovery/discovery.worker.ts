import { discoverStructure } from './discoverStructure.ts';
import type { DiscoveryRequest, DiscoveryResponse } from './runDiscovery.ts';

self.onmessage = ({ data }: MessageEvent<DiscoveryRequest>) => {
  let response: DiscoveryResponse;
  try {
    response = { ok: true, result: discoverStructure(data.draws, data.config, data.vectors) };
  } catch (error: unknown) {
    response = { ok: false, message: error instanceof Error ? error.message : 'Discovery failed' };
  }
  self.postMessage(response);
};
