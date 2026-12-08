import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

// Tests de integración: Postgres 18 y Mailpit con Testcontainers (necesitan Docker).
export default defineConfig(() => ({
  root: import.meta.dirname,
  cacheDir: '../../../node_modules/.vite/libs/api/customers-integration',
  plugins: [swc.vite({ module: { type: 'es6' } })],
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    name: 'api-customers-integration',
    watch: false,
    globals: true,
    environment: 'node',
    include: ['src/**/*.int-spec.ts'],
    globalSetup: ['../db/testing/global-setup.ts', '../platform/testing/mailpit-global-setup.ts'],
    testTimeout: 60_000,
    hookTimeout: 180_000,
    reporters: ['default'],
  },
}));
