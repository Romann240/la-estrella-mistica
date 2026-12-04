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
  - El back no toca carpetas del front y el front no toca `apps/api`.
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

- **Se comunican solo por su API pública** (el servicio que cada módulo exporta). Nunca se importa el repositorio, el esquema ni un archivo interno de otro módulo.
- **Un solo schema de Postgres;** cada tabla lleva el prefijo de su módulo (`inventory_stock`, `orders_orders`).
- Las transacciones que cruzan módulos (por ejemplo, pago aprobado → reserva convertida → pedido pagado) las coordina el módulo dueño del caso de uso, pasando la transacción por la API pública.

## Comandos

A COMPLETAR EN EL 02 (instalación, lint, tests, build, Docker Compose de desarrollo y worktrees).

## Git

- **Ramas:** `back/<prompt>-<tema>`, `front/<prompt>-<tema>` y `contracts/<tema>`, siempre desde `main`.
- **Commits:** Conventional Commits con el mensaje en español. Tipos: `feat`, `fix`, `docs`, `test`, `refactor`, `chore`, `ci`, `build`. Scope = módulo o área: `feat(inventory): …`, `docs(domain): …`.
- **PR en borrador desde el primer push.** `git merge origin/main` todos los días. A `main` se entra solo por PR.
