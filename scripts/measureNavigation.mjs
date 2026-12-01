import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { parseFdjCsv } from '../apps/web/src/data/parseFdjCsv.ts';

const requireWeb = createRequire(new URL('../apps/web/package.json', import.meta.url));
const { chromium } = requireWeb('playwright');
const url = process.env.PERF_URL || 'http://127.0.0.1:5186/evaluation';
const runs = Number(process.env.PERF_RUNS || 3);
if (!Number.isInteger(runs) || runs < 1 || runs > 100) throw new Error('PERF_RUNS must be an integer from 1 to 100');
const csv = await readFile(new URL('../apps/web/public/results/euromillions_202002.csv', import.meta.url), 'utf8');
const drawCount = parseFdjCsv(csv).length;
const viewport = { width: 1366, height: 900 };
const browser = await chromium.launch(process.env.PERF_CHROMIUM_PATH
  ? { executablePath: process.env.PERF_CHROMIUM_PATH } : { channel: 'chrome' });
const results = [];

try {
  for (let run = 0; run < runs; run += 1) {
    const page = await browser.newPage({ viewport });
    // Measure public analysis independently from API/session latency.
    await page.route('**/api/**', (route) => route.fulfill({ status: 401, contentType: 'application/json', body: '{}' }));
    await page.addInitScript(() => {
      localStorage.setItem('izeetok:evaluated-grid', JSON.stringify({ numbers: [3, 7, 19, 31, 42], stars: [2, 9] }));
      window.navigationLongTasks = [];
      new PerformanceObserver((list) => {
        window.navigationLongTasks.push(...list.getEntries().map((entry) => ({ start: entry.startTime, duration: entry.duration })));
      }).observe({ type: 'longtask', buffered: true });
    });
    await page.goto(url);
    await page.getByTestId('grid-score-structure').waitFor();
    await page.getByTestId('variations').locator('li').nth(2).waitFor();
    for (const [index, route] of ['geometry', 'discovery', 'geometry', 'discovery'].entries()) {
      // Start timing inside the browser, excluding Playwright's click auto-waits.
      await page.evaluate((route) => {
        window.navigationStart = performance.now();
        const link = [...document.querySelectorAll('nav a[href]')].find((item) => new URL(item.href).pathname.endsWith(`/${route}`));
        if (!link) throw new Error(`Missing navigation link: ${route}`);
        link.click();
      }, route);
      await page.waitForFunction(({ route, drawCount }) => {
        const points = document.querySelectorAll('main .recharts-scatter-symbol, main [data-testid="scatter-point"]').length;
        return route === 'geometry'
          ? document.querySelector('[data-testid="nearest-neighbors"]') && points >= drawCount * 2
          : document.querySelectorAll('[data-testid="family-card"]').length > 0 && points >= drawCount;
      }, { route, drawCount }, { timeout: 60000 });
      const measurement = await page.evaluate(() => new Promise((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => {
          const tasks = window.navigationLongTasks.filter((task) => task.start >= window.navigationStart);
          resolve({
            ms: Math.round(performance.now() - window.navigationStart),
            longTasks: tasks.length,
            longestTask: Math.round(Math.max(0, ...tasks.map((task) => task.duration))),
          });
        }));
      }));
      results.push({ run, route, visit: index < 2 ? 'first' : 'return', ...measurement });
    }
    await page.close();
  }
  const summary = [];
  for (const route of ['geometry', 'discovery']) {
    for (const visit of ['first', 'return']) {
      const samples = results.filter((result) => result.route === route && result.visit === visit).map((result) => result.ms).sort((a, b) => a - b);
      const middle = Math.floor(samples.length / 2);
      summary.push({ route, visit, medianMs: (samples[middle] + samples[Math.floor((samples.length - 1) / 2)]) / 2, minMs: samples[0], maxMs: samples.at(-1) });
    }
  }
  console.log(JSON.stringify({ url, runs, viewport, browser: browser.version(), drawCount,
    csvSha256: createHash('sha256').update(csv).digest('hex'), results, summary }, null, 2));
} finally {
  await browser.close();
}
