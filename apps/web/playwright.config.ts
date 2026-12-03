import { defineConfig } from '@playwright/test';

const PORT = 5183;

export default defineConfig({
  testDir: './e2e',
  workers: 2,
  use: {
    baseURL: `http://localhost:${PORT}`,
    channel: 'chrome',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: `pnpm exec vite build --mode e2e && pnpm exec vite preview --port ${PORT} --strictPort`,
    env: { VITE_API_URL: '/api', VITE_BASE_PATH: '/' },
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
