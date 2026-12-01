import type { Draw } from '../analysis/draw/Draw.ts';
import { prepareHistory } from '../analysis/draw/prepareHistory.ts';

export const createDrawDataset = async (draws: Draw[]) => {
  // Hash all fields and preserve row order: corrections and PCA row order matter.
  const content = new TextEncoder().encode(JSON.stringify(draws));
  const digest = await crypto.subtle.digest('SHA-256', content);
  const revision = [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  return { draws, revision, prepared: prepareHistory(draws) };
};
