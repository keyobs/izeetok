// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { clearSessionStorage, readSessionJSON, removeSessionItem, writeSessionJSON } from './sessionStorage.ts';

describe('sessionStorage helpers', () => {
  afterEach(() => {
    sessionStorage.clear();
  });

  it('returns null when the key is absent', () => {
    expect(readSessionJSON('missing-key')).toBeNull();
  });

  it('round-trips a JSON-serializable value', () => {
    writeSessionJSON('grid', { numbers: [3, 7, 19, 31, 42], stars: [2, 9] });

    expect(readSessionJSON('grid')).toEqual({ numbers: [3, 7, 19, 31, 42], stars: [2, 9] });
  });

  it('returns null instead of throwing on corrupted content', () => {
    sessionStorage.setItem('corrupted', 'not json{');

    expect(readSessionJSON('corrupted')).toBeNull();
  });

  it('removes a single value and leaves the others', () => {
    writeSessionJSON('to-remove', 42);
    writeSessionJSON('to-keep', 7);

    removeSessionItem('to-remove');

    expect(readSessionJSON('to-remove')).toBeNull();
    expect(readSessionJSON('to-keep')).toBe(7);
  });

  it('clears every value', () => {
    writeSessionJSON('a', 1);
    writeSessionJSON('b', 2);

    clearSessionStorage();

    expect(sessionStorage.length).toBe(0);
  });
});
