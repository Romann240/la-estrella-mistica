## Resumen

<!-- Qué cambia y por qué. Prompt o tema: -->

## Cómo se probó

<!-- Comandos que corriste y qué viste. -->

- [ ] `pnpm lint` · `pnpm typecheck` · `pnpm test` · `pnpm build`
- [ ] `pnpm test:integration` (si toca la API o la base)
- [ ] `pnpm e2e` (si toca la tienda o el panel)
- [ ] `pnpm format:check`

## Reglas de CLAUDE.md

- [ ] Toqué solo carpetas de mi rol (back: `apps/api`, `libs/api/*`, infra, CI; front: `apps/tienda`, `apps/panel`, `libs/ui/*`, `libs/data-access`).
- [ ] Ningún servicio real sin aprobación (Mercado Pago, Resend, S3, correos, APIs públicas).
- [ ] Sin secretos en el repo.
- [ ] Ningún dato de negocio inventado: lo pendiente dice `A VALIDAR`.
- [ ] Ningún pendiente suelto: `A VALIDAR` o `A COMPLETAR EN EL NN`.
- [ ] Las reglas del dominio que toqué tienen tests que las nombran (`R-…`).

## Contratos

- [ ] No toca `libs/contracts`.
- [ ] Toca `libs/contracts`: es una rama `contracts/<tema>` y la propuesta está en `docs/contracts/proposals/`.
