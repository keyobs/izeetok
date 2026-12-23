import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel';
import { createHash } from 'node:crypto'
import { basename } from 'node:path'
import { fileURLToPath } from 'node:url'

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => ({
  envDir: fileURLToPath(new URL('../../', import.meta.url)),
  base: process.env.VITE_BASE_PATH || '/',
  resolve: {
    tsconfigPaths: true,
  },
  plugins: [
    command === 'serve' && mode !== 'test' && babel({
      include: /\.[jt]sx$/,
      plugins: [['module:@locator/babel-jsx', { env: 'development' }]],
    }),
    react(),
  ],
  css: {
    modules: {
      // "<Component>_<class>" (e.g. ProposalsList_list) so a class seen in the
      // dev tools points straight at the file to edit. Builds append a short
      // hash of the file path: two views may reuse a component name, and
      // their styles must not merge.
      generateScopedName: (local: string, filename: string) => {
        const component = basename(filename.split('?')[0]).replace(/\.module\.s?css$/, '');
        if (command === 'serve') return `${component}_${local}`;
        const hash = createHash('sha256').update(filename.split('?')[0]).digest('hex').slice(0, 5);
        return `${component}_${local}_${hash}`;
      },
    },
  },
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
    // Let jsdom provide browser storage instead of Node 26's server-side API.
    execArgv: ['--no-webstorage'],
    setupFiles: ['./src/testing/testSetup.ts'],
    // Half the cores: the heavy analysis tests starve each other beyond that.
    maxWorkers: '50%',
    projects: [
      // Components and hooks render into jsdom.
      { extends: true, test: { name: 'dom', environment: 'jsdom', include: ['src/**/*.test.tsx'] } },
      // Pure logic skips the jsdom start-up; a .ts test that needs the DOM
      // opts in with a `// @vitest-environment jsdom` docblock.
      { extends: true, test: { name: 'node', environment: 'node', include: ['src/**/*.test.ts'] } },
    ],
  },
}));
