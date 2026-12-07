# 0011 · Versiones del stack

- **Estado:** aceptada
- **Fecha:** 2026-12-07
- **Reemplaza en parte:** [0002](0002-monolito-modular-nestjs.md) (la versión de NestJS) y aclara [0004](0004-contracts-frontera-unica.md) (la versión de zod)

## Contexto

El 01 fijó "NestJS 11" y "zod v1" sin haber mirado el registry de npm, y dejó la versión de Node para el 02. Al armar el monorepo (07/12/2026):

- NestJS 11 tiene el tag `legacy` en npm. El 12 salió el 27/08/2026 y va por el 12.6.3. Nx 24 genera Nest 12 por defecto.
- "zod v1" en el ADR 0004 y en la sección 7 del contexto común es un error de redacción: se refiere a los **contratos v1**, escritos con zod 4. zod 1 no existe como opción.
- TypeScript 7 ya salió, pero Angular 22 pide `>=6.0 <6.1`, typescript-eslint pide `<6.1` y Nx `^5.8 || ^6`.

## Decisión

| Pieza | Versión | Por qué |
| --- | --- | --- |
| Node | 24 LTS (`.node-version`: 24.22.1; `engines`: `>=24.15.0 <25`) | Angular 22 pide `^24.15.0` |
| pnpm | 12.26.0 (`packageManager`) | pnpm descarga solo esa versión |
| Nx | 24.1.1, sin Nx Cloud (`neverConnectToCloud`) | Soporta Angular 20 a 22 y Nest 10 a 12 |
| Angular | 22.2.x | Es la línea que Nx 24.1.1 prueba y genera; la 22.3 llega con `nx migrate` |
| NestJS | **12** | Proyecto sin código: migrar hoy no cuesta nada; con el 11 habría que migrar antes de producción |
| TypeScript | 6.0.3 | Ver contexto |
| zod | 4 | Los contratos son la v1; la librería es zod 4 |
| Vitest | 5 | Angular con `@angular/build:unit-test`; Nest con `unplugin-swc` |
| Playwright | 1.65 con `@axe-core/playwright` | Solo Chromium en la Fase 0 |

- `package.json` lleva **versiones exactas** (`save-exact=true` en `.npmrc`). Las subas se hacen con `nx migrate` y un PR propio.
- **Nest 12 es solo ESM.** La API se empaqueta con webpack y corre en Node 24, que carga ESM desde CommonJS sin flags.

## Alternativas descartadas

- **NestJS 11:** recibe parches, pero tiene el tag `legacy`; arrancar un proyecto nuevo en la versión anterior obliga a migrar en medio de la Fase 1.
- **TypeScript 7:** ni Angular ni typescript-eslint lo soportan todavía.
- **Angular 22.3:** sale de la combinación que Nx 24.1.1 tiene probada.

## Consecuencias

- Los prompts que digan "NestJS 11" se leen como "NestJS 12".
- Las actualizaciones de Nx, Angular, Nest y TypeScript van juntas, con `nx migrate`.
