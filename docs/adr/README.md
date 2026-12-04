# Decisiones de arquitectura (ADR)

Formato MADR corto: contexto, decisión, alternativas descartadas y consecuencias. Un archivo por decisión, `NNNN-titulo.md`, numerado en orden.

- Una decisión aceptada no se edita para cambiarla: se escribe un ADR nuevo que la **reemplaza** y se marca la vieja como `reemplazada por NNNN`.
- Las reglas de dominio que una decisión implica viven en [`../domain/reglas.md`](../domain/reglas.md); el ADR explica el porqué.

| # | Título | Estado |
| --- | --- | --- |
| [0001](0001-monorepo-nx-pnpm.md) | Monorepo Nx con pnpm | aceptada |
| [0002](0002-monolito-modular-nestjs.md) | Monolito modular NestJS con un solo schema y prefijos | aceptada |
| [0003](0003-postgres-drizzle-sin-redis.md) | Postgres 18 con Drizzle, sin Redis, PostGIS ni WebSocket | aceptada |
| [0004](0004-contracts-frontera-unica.md) | `libs/contracts` (zod) como única frontera entre front y back | aceptada |
| [0005](0005-stock-version-movimientos-reservas.md) | Stock: tabla con `version`, movimientos y reservas | aceptada |
| [0006](0006-pagos-mercadopago-checkout-pro.md) | Pagos con Mercado Pago Checkout Pro detrás de `PaymentGateway` | aceptada (detalles a verificar en el 07) |
| [0007](0007-autenticacion-y-sesiones.md) | Autenticación de admins y clientes, y sesiones | aceptada |
| [0008](0008-errores-rfc9457.md) | Errores RFC 9457 con `code` estable | aceptada |
| [0009](0009-servicios-externos-con-dobles.md) | Servicios externos detrás de interfaces, con dobles locales | aceptada |
| [0010](0010-vista-previa-referencia-visual.md) | La vista previa como referencia visual | aceptada |
