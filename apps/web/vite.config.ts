import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel';
import { fileURLToPath } from 'node:url'

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => ({
  envDir: fileURLToPath(new URL('../../', import.meta.url)),
  base: process.env.VITE_BASE_PATH || '/',
  plugins: [
    command === 'serve' && mode !== 'test' && babel({
      include: /\.[jt]sx$/,
      plugins: [['module:@locator/babel-jsx', { env: 'development' }]],
    }),
    react(),
  ],
  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3001',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
  test: {
    environment: 'jsdom',
    // Let jsdom provide browser storage instead of Node 26's server-side API.
    execArgv: ['--no-webstorage'],
    setupFiles: ['./src/testing/testSetup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
  },
}));
