import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'

// https://vite.dev/config/
export default defineConfig({
  envDir: fileURLToPath(new URL('../../', import.meta.url)),
  base: process.env.VITE_BASE_PATH || '/',
  plugins: [react()],
  test: {
    environment: 'jsdom',
    // Let jsdom provide browser storage instead of Node 26's server-side API.
    execArgv: ['--no-webstorage'],
    setupFiles: ['./src/testing/testSetup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
  },
})
