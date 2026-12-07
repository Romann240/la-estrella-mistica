import { defineConfig } from 'vitest/config';

export default defineConfig(() => ({
  root: import.meta.dirname,
  cacheDir: '../../node_modules/.vite/libs/contracts',
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    name: 'contracts',
    watch: false,
    globals: true,
    environment: 'node',
    include: ['{src,tests}/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}'],
    reporters: ['default'],
    coverage: {
      reportsDirectory: '../../coverage/libs/contracts',
      provider: 'v8' as const,
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.spec.ts', 'src/**/index.ts'],
      // Gate del 03A: al menos 95 % en las máquinas de estados y en los serializadores de la URL.
      thresholds: {
        'src/**/state-machine.ts': { statements: 95, branches: 95, functions: 95, lines: 95 },
        'src/**/query*.ts': { statements: 95, branches: 95, functions: 95, lines: 95 },
      },
    },
  },
}));
