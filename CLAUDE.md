# CLAUDE.md · La Estrella Mística

Tienda online de productos esotéricos con pago por Mercado Pago Checkout Pro, cuentas de cliente obligatorias para comprar y un panel de administración (productos, stock, pedidos, envíos, clientes, terapias y configuración). Las terapias se consultan por WhatsApp.
Monorepo Nx con tres apps: `apps/tienda` (Angular, SSR por ruta), `apps/panel` (Angular, CSR) y `apps/api` (NestJS, monolito modular), más `libs/contracts` como frontera.
**Toda la verdad está en `docs/`:** decisiones en `docs/adr/`, dominio en `docs/domain/`, aspecto en `docs/design/vista-previa/`.

## Antes de escribir nada

1. Leé `docs/domain/reglas.md`, `docs/domain/maquina-de-estados.md` y el ADR del área que vas a tocar.
2. **Relevamiento con parada obligatoria:** cada prompt arranca con un bloque 0 sin escribir archivos. Mostrás lo que encontraste (contradicciones, plan, preguntas) y **parás** hasta tener respuesta.
3. Si `docs/` y el código no coinciden, decilo. No "arregles" uno en silencio para que coincida con el otro.

## Reglas que no se rompen

- **Quién toca qué:**
  - **Back:** `apps/api`, `libs/api/*`, infraestructura, CI y `docs/domain/`.
  - **Front:** `apps/tienda`, `apps/panel`, `libs/ui/*` y `libs/data-access`.
  - El back no toca carpetas del front y el front no toca `apps/api` **ni `libs/api/*`**.
  - Las fronteras de código las hace cumplir ESLint (`@nx/enforce-module-boundaries`, tags `scope:*` y `type:*` en `eslint.config.mjs`): no se desactivan para "hacer pasar" un import.
  - `libs/contracts` es compartido y **solo se cambia en una rama `contracts/<tema>`.**
- **Los contratos no se cambian en ramas de feature.** Si falta algo, escribí una propuesta en `docs/contracts/proposals/NNNN-*.md` y seguí con un tipo local.
- **Ningún servicio real sin aprobación explícita en el chat:** ni Mercado Pago (tampoco su sandbox), ni Resend, ni S3, ni correos, ni ninguna API pública. Se prueba con dobles locales: Mailpit, MinIO y el falso de Mercado Pago.
- **Sin secretos en el repo,** ni siquiera de test. `.env.example` lleva `A VALIDAR` o valores obviamente falsos.
- **No se inventan datos de negocio:** precios, categorías, intenciones, costos de envío, textos legales, textos de terapias, testimonios y nombres reales quedan `A VALIDAR`. Los ejemplos se marcan como ejemplos ("Ejemplo · …").
- **Nunca dos sesiones de Claude Code sobre la misma carpeta.** Una sesión por worktree.
- **Ningún pendiente suelto en comentarios ni en docs:** lo pendiente es `A VALIDAR` (decisión de negocio) o `A COMPLETAR EN EL NN` (trabajo técnico de un prompt futuro).
- **Las reglas del dominio se prueban con tests que las nombran:** `it('R-STOCK-03: …')`.

## Convenciones

- **Idiomas (D1):** documentación y textos de UI en español rioplatense (tratando de vos). Identificadores de código, tablas, columnas y valores de enum en inglés: `snake_case` en SQL, `camelCase` en TypeScript. El mapeo está en `docs/domain/glosario.md`.
- **IDs (D2):** `uuid` v7 generado por Postgres (`uuidv7()`). El pedido tiene además `code` (`EM-` + 6 caracteres Crockford base32) para mostrar y `tracking_token` (128 bits aleatorios en base64url) para el link público. Nunca se expone nada secuencial.
- **Montos (D3):** `bigint` en centavos, precios finales con impuestos. Sufijo `_cents` en SQL y `Cents` en TypeScript. Los calcula siempre el servidor.
- **Fechas (D4):** `timestamptz` en UTC. Se muestran en `America/Argentina/Buenos_Aires`.
- **Errores (D25):** RFC 9457 `application/problem+json` con un `code` estable en `SCREAMING_SNAKE_CASE`. El catálogo está en `docs/domain/errores.md` y se implementa en `libs/contracts`. El front tiene un mensaje es-AR por `code`.
- **Referencia visual (D26):** el aspecto lo define `docs/design/vista-previa/`; el comportamiento lo define `docs/domain/`.

## Módulos de la API

`identity`, `customers`, `catalog`, `inventory`, `orders`, `payments`, `shipping`, `therapies`, `media` y `settings`, más `audit_events` como servicio transversal.

- Cada módulo es una librería Nx en `libs/api/<modulo>` (`@estrella/api/<modulo>`). `apps/api` solo los compone.
- **Se comunican solo por su API pública** (el `index.ts` de la librería). Nunca se importa el repositorio, el esquema ni un archivo interno de otro módulo: ESLint rechaza `@estrella/**/src/**` y las rutas relativas entre proyectos.
- Las dependencias entre módulos forman un grafo sin ciclos (Nx rechaza los ciclos).
- **Un solo schema de Postgres;** cada tabla lleva el prefijo de su módulo (`inventory_stock`, `orders_orders`).
- Las transacciones que cruzan módulos (por ejemplo, pago aprobado → reserva convertida → pedido pagado) las coordina el módulo dueño del caso de uso, pasando la transacción por la API pública.

## Comandos

Requisitos: Node 24 (`.node-version`), pnpm (baja solo la versión de `packageManager`) y Docker Desktop andando.

**Desde cero** (en la carpeta del clon o del worktree):

```bash
pnpm install --frozen-lockfile
pnpm dev:env
docker compose up -d --wait
pnpm exec playwright install chromium
pnpm db:migrate && pnpm db:seed
pnpm dev
```

`pnpm dev:env` crea el `.env` con contraseñas aleatorias y no pisa uno existente. **En los worktrees no lo corras:** copiá el `.env` del clon (ver `docs/runbooks/worktrees.md`), porque los contenedores son compartidos.

| Comando | Qué hace |
| --- | --- |
| `pnpm dev` | API en `:3000`, tienda en `:4200` y panel en `:4300`, con proxy de `/api` al 3000 |
| `pnpm exec nx serve <proyecto>` | Una sola app (`api`, `tienda` o `panel`) |
| `pnpm lint` · `pnpm typecheck` · `pnpm test` · `pnpm build` | Todo el repo (Vitest para los unitarios) |
| `pnpm test:integration` | Tests contra Postgres 18 real con Testcontainers (necesita Docker) |
| `pnpm e2e` | Playwright + axe, solo Chromium |
| `pnpm format` · `pnpm format:check` | Prettier (los `.md` quedan afuera a propósito) |
| `pnpm exec nx affected -t lint typecheck test build` | Solo lo afectado contra `main`, como la CI |
| `pnpm db:migrate` | Aplica las migraciones pendientes a `DATABASE_URL` (del `.env`) |
| `pnpm db:seed` · `pnpm db:seed:perf` | Datos de ejemplo idempotentes (24 productos) · 2000 productos para pruebas de búsqueda. `SEED_ADMIN_EMAIL` crea el admin |
| `pnpm db:reset` | Borra y recrea la base de desarrollo vacía (solo contra `localhost`) |
| `pnpm db:generate` | Genera una migración con `drizzle-kit generate` a partir de los `schema.ts`. **Se revisa a mano; nunca se usa `push`** |
| `docker compose up -d --wait` · `docker compose down` | Postgres `:5432`, Mailpit (SMTP `:1025`, UI `:8025`) y RustFS (S3 `:9000`, consola `:9001`) |

**La API con un admin de desarrollo** (con Docker andando y el `.env` de `pnpm dev:env`):

```bash
pnpm db:migrate && pnpm db:seed
pnpm api:admin create admin.ejemplo@example.com
pnpm exec nx serve api
```

- Los emails (códigos del admin y del cliente) llegan a Mailpit: http://localhost:8025.
- El primer ingreso del admin pide configurar el TOTP: ver `docs/runbooks/admin.md`.
- El flujo del cliente con `curl` (registro, código en Mailpit, verificación e ingreso) está en `tools/scripts/flujo-cliente.sh`.
- Las cookies de sesión son `em_sid` (cliente) y `em_admin_sid` (admin). Todo lo que no es `GET` lleva el header `X-XSRF-TOKEN` con la cookie `XSRF-TOKEN` (la deja `GET /api/v1/auth/csrf`).
- `pnpm api:admin reset-totp <email>` resetea el TOTP de un admin.

**Tests de integración de la API:** cada librería con `test-integration` usa Postgres y Mailpit de Testcontainers (`globalSetup` de `libs/api/db/testing` y `libs/api/platform/testing`) y arma la app con `createTestApp` de `@estrella/api/platform/testing`, con un `FakeClock`.

**Carpetas:**

| Carpeta | Para qué |
| --- | --- |
| `C:\lla_estrella_mistica_web\la-estrella-mistica` | Clon principal: queda en `main` y solo se usa para crear los worktrees |
| `C:\la_estrella_mistica\wt-back` | Worktree del back (desde el 03) |
| `C:\la_estrella_mistica\wt-front` | Worktree del front (desde el 03-FRONT) |

**En Windows:** activá las rutas largas (`LongPathsEnabled`; el repo ya tiene `core.longpaths`). En Git Bash, un comando de Docker con rutas absolutas del contenedor necesita `MSYS_NO_PATHCONV=1`.

## Git

- **Ramas:** `back/<prompt>-<tema>`, `front/<prompt>-<tema>` y `contracts/<tema>`, siempre desde `main`.
- **Commits:** Conventional Commits con el mensaje en español. Tipos: `feat`, `fix`, `docs`, `test`, `refactor`, `chore`, `ci`, `build`. Scope = módulo o área: `feat(inventory): …`, `docs(domain): …`.
- **PR en borrador desde el primer push.** `git merge origin/main` todos los días. A `main` se entra solo por PR.
