import path from 'node:path';
import { defineConfig } from 'vitest/config';

const rootNodeModules = path.resolve(import.meta.dirname, '../../node_modules');

export default defineConfig({
  root: import.meta.dirname,
  resolve: {
    dedupe: ['react', 'react-dom', 'react-dom/client'],
    alias: [
      { find: /^@\//, replacement: `${path.resolve(__dirname, 'src')}/` },
      { find: /^react$/, replacement: path.join(rootNodeModules, 'react/index.js') },
      { find: /^react\/jsx-runtime$/, replacement: path.join(rootNodeModules, 'react/jsx-runtime.js') },
      { find: /^react\/jsx-dev-runtime$/, replacement: path.join(rootNodeModules, 'react/jsx-dev-runtime.js') },
      { find: /^react-dom$/, replacement: path.join(rootNodeModules, 'react-dom/index.js') },
      { find: /^react-dom\/client$/, replacement: path.join(rootNodeModules, 'react-dom/client.js') },
    ],
  },
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
    server: {
      deps: {
        inline: [/@testing-library/],
      },
    },
  },
});
