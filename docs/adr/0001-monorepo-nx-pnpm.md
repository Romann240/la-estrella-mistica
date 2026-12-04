# 0001 · Monorepo Nx con pnpm

- **Estado:** aceptada
- **Fecha:** 2026-12-03

## Contexto

El proyecto tiene tres aplicaciones (tienda, panel y API) que comparten contratos, y una sola persona trabaja en el front y en el back. Hace falta que un cambio de contrato rompa la compilación de los dos lados en el mismo PR, y que las fronteras entre carpetas se puedan hacer cumplir con herramientas y no solo con disciplina.

## Decisión

- Un solo repo, `la-estrella-mistica`, privado en GitHub, con **Nx** y **pnpm**.
- Node LTS (la versión exacta se fija en el 02).
- Estructura: `apps/tienda`, `apps/panel`, `apps/api`, `libs/contracts`, `libs/ui/*`, `libs/data-access` y `libs/api/*`.
- Las fronteras se hacen cumplir con las reglas de dependencias de Nx (tags por capa y por rol) y con CODEOWNERS.
- Dos `git worktree` (back y front) sobre el mismo clon, una carpeta por rol.

## Alternativas descartadas

- **Dos repos (front y back) con un paquete de contratos publicado:** obliga a versionar y publicar los contratos en cada cambio; el desfasaje entre repos es justo el problema que queremos evitar.
- **Turborepo:** sirve, pero Nx trae generadores para Angular y NestJS y reglas de frontera de módulos integradas.
- **npm o yarn workspaces sin orquestador:** sin caché de tareas ni grafo de dependencias para correr solo lo afectado en la CI.

## Consecuencias

- La CI corre solo lo afectado por cada PR.
- Hay que aprender y mantener la configuración de Nx; las actualizaciones de Nx, Angular y NestJS se coordinan.
- Las dependencias externas están en un solo `pnpm-lock.yaml`: un cambio de versión afecta a todo el repo.
