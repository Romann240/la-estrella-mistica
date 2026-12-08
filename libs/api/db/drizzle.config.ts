import { defineConfig } from 'drizzle-kit';

/**
 * Las tablas viven en cada módulo (`libs/api/<modulo>/src/schema.ts`) y los enums en este
 * proyecto. Se juntan por glob, sin imports entre módulos (decisión del 03B).
 * Se usa solo `drizzle-kit generate`: nunca `push` (ADR 0003). Correr desde la raíz.
 */
export default defineConfig({
  dialect: 'postgresql',
  schema: ['./libs/api/db/src/lib/enums.ts', './libs/api/*/src/schema.ts'],
  out: './libs/api/db/migrations',
  strict: true,
  verbose: true,
});
