import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { load } from 'cheerio';
import { parseFdjResult } from '../src/parseFdjResult.js';

const html = readFileSync(new URL('./fixtures/fdj-2026-12-01.html', import.meta.url), 'utf8');

test('extracts official identity and sorted grid from reduced real FDJ markup', () => {
  assert.deepEqual(parseFdjResult(html, '2026-12-01'), {
    id: '26096', date: '2026-12-01', numbers: [10, 14, 15, 17, 23], stars: [8, 12], source: 'fdj-html',
  });
});

test('incomplete publication remains pending even with numbers in adverts and scripts', () => {
  const $ = load(html);
  $('#ball-secondary-ball12').remove();
  $('body').append('<aside>1 2 3 4 5 6 7</aside>');
  assert.equal(parseFdjResult($.html(), '2026-12-01'), null);
});

test('rejects wrong date, missing identity, invalid grid and contradictory data', () => {
  assert.throws(() => parseFdjResult(html, '2026-12-04'), /date/);
  assert.throws(() => parseFdjResult(html.replace('26096', 'bad-id'), '2026-12-01'), /identifier/);
  const $ = load(html);
  $('#ball-primary-ball10').text('14');
  assert.throws(() => parseFdjResult($.html(), '2026-12-01'));
  assert.throws(() => parseFdjResult(html.replace('ball-primary-ball10', 'ball-primary-ball11').replace('>10<', '>11<'), '2026-12-01'), /Conflicting/);
  const missing = load(html);
  missing('script').remove();
  assert.throws(() => parseFdjResult(missing.html(), '2026-12-01'), /official FDJ data/);
});

test('accepts Flight records split across script chunks without running JavaScript', () => {
  const $ = load(html);
  const script = $('script').text();
  const payload: unknown = JSON.parse(script.slice('self.__next_f.push('.length, -1));
  assert.ok(Array.isArray(payload) && typeof payload[1] === 'string');
  const data = payload[1];
  const half = Math.floor(data.length / 2);
  $('script').remove();
  for (const chunk of [data.slice(0, half), data.slice(half)]) $('body').append(`<script>self.__next_f.push(${JSON.stringify([1, chunk])})</script>`);
  assert.equal(parseFdjResult($.html(), '2026-12-01')?.id, '26096');
});
