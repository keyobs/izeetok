import { afterEach } from 'vitest';
import { webcrypto } from 'node:crypto';
import { cleanup } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';

// jsdom supplies crypto but not SubtleCrypto, which browsers use for dataset IDs.
Object.defineProperty(globalThis.crypto, 'subtle', { value: webcrypto.subtle, configurable: true });

afterEach(() => {
  cleanup();
});
