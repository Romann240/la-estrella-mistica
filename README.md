# La Estrella Mística

Tienda online de productos esotéricos (velas, sahumerios, esencias y más) con pago por Mercado Pago, cuentas de cliente, seguimiento de pedidos y consultas de terapias por WhatsApp. Incluye un panel de administración para productos, stock, pedidos, envíos, clientes, terapias y configuración.

## Estado

**Fase 0 · Cimientos.** El monorepo (Nx con pnpm) ya tiene las apps y librerías vacías, los tests, la CI y el Docker Compose de desarrollo. Todavía no hay dominio: los contratos y el esquema llegan en el 03.

| Fase | Contenido |
| --- | --- |
| 0 · Cimientos | Repo, documentación, monorepo, CI, contratos, esquema, seed y tokens |
| 1 · MVP | Tienda con cuentas y Mercado Pago, terapias por WhatsApp y panel completo. Staging y producción |
| 2 | Reembolsos automáticos, cupones, seguimiento integrado con el correo, cotización en línea y efectivo |
| 3 | Agenda de terapias, reseñas, newsletter y métricas |

## Dónde está cada cosa

| Qué | Dónde |
| --- | --- |
| Reglas para trabajar en el repo (personas y Claude Code) | [`CLAUDE.md`](CLAUDE.md) |
| Decisiones de arquitectura | [`docs/adr/`](docs/adr/README.md) |
| Dominio: glosario, reglas, estados, modelo de datos, flujos y errores | [`docs/domain/`](docs/domain/) |
| Pendientes de negocio (`A VALIDAR`) | [`docs/domain/a-validar.md`](docs/domain/a-validar.md) |
| Referencia visual | [`docs/design/vista-previa/`](docs/design/vista-previa/README.md) |
| Propuestas de cambio de contratos | [`docs/contracts/proposals/`](docs/contracts/proposals/README.md) |
| Runbooks (tareas que hace una persona con credenciales) | [`docs/runbooks/`](docs/runbooks/README.md) |

## Cómo se trabaja

- **Ramas**, siempre desde `main`:
  - `back/<prompt>-<tema>` para la API, la infraestructura y `docs/domain/`;
  - `front/<prompt>-<tema>` para la tienda, el panel y las librerías de UI;
  - `contracts/<tema>` para cualquier cambio en `libs/contracts`.
- **Un PR en borrador desde el primer push.** `main` se integra todos los días con `git merge origin/main`.
- **Commits:** Conventional Commits con el mensaje en español (`feat(orders): reserva de stock al crear el pedido`).
- **Una persona hace front y back:** se usan dos `git worktree`, una carpeta y una ventana de VS Code por rol. Nunca dos sesiones de Claude Code sobre la misma carpeta. Ver [`docs/runbooks/worktrees.md`](docs/runbooks/worktrees.md).
- **Sin servicios reales sin aprobación y sin secretos en el repo.** Ver [`CLAUDE.md`](CLAUDE.md).

## Cómo se levanta

Con Node 24, pnpm y Docker Desktop:

```bash
pnpm install --frozen-lockfile
pnpm dev:env
docker compose up -d --wait
pnpm exec playwright install chromium
pnpm dev
```

La API queda en `http://localhost:3000/api/health`, la tienda en `http://localhost:4200` y el panel en `http://localhost:4300`. El resto de los comandos está en [`CLAUDE.md`](CLAUDE.md#comandos).
