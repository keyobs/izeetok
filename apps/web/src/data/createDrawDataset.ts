import type { Draw } from '@izeetok/analysis/draw/Draw';
import { prepareHistory } from '@izeetok/analysis/draw/prepareHistory';

export const createDrawDataset = async (draws: Draw[], officialRevision?: string) => {
  if (officialRevision) return { draws, revision: officialRevision, prepared: prepareHistory(draws) };
  // Hash all fields and preserve row order: corrections and PCA row order matter.
  const content = new TextEncoder().encode(JSON.stringify(draws));
  const digest = await crypto.subtle.digest('SHA-256', content);
  const revision = [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  return { draws, revision, prepared: prepareHistory(draws) };
};
