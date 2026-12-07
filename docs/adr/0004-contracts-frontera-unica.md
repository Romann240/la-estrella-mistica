# 0004 · `libs/contracts` (zod) como única frontera entre front y back

- **Estado:** aceptada; [0011](0011-versiones-del-stack.md) aclara que "zod v1" son los contratos v1 con zod 4
- **Fecha:** 2026-12-03

## Contexto

El front y el back avanzan en paralelo, en chats y worktrees distintos. El front trabaja contra mocks hasta el 08-FRONT. Si los tipos se definen dos veces, divergen.

## Decisión

- `libs/contracts` contiene, con **zod v1**:
  - los esquemas de request y response;
  - el registro de endpoints (`defineEndpoint`), bajo `/api/v1`;
  - las máquinas de estados del pedido y del pago, como datos con funciones puras;
  - el enum cerrado de `code` de error y su estado HTTP;
  - el esquema de cada clave de `settings` y el subconjunto público;
  - los serializadores de filtros de la URL;
  - fixtures de ejemplo validados contra sus esquemas.
- **Es lo único que comparten el front y el back.** La API valida con estos esquemas; el front genera su cliente y sus mocks a partir de ellos.
- **No se cambia en ramas de feature.** Un cambio va en un PR `contracts/<tema>`, precedido por una propuesta en `docs/contracts/proposals/`.
- La v1 se puede cambiar libremente hasta la salida a producción; después, solo con cambios compatibles o una v2.

## Alternativas descartadas

- **OpenAPI generado desde NestJS:** el front depende de que el back esté hecho para tener tipos.
- **Tipos TypeScript sin validación en tiempo de ejecución:** no protegen el borde de la API.
- **tRPC:** acopla el front al framework del back y no da una API REST documentable.

## Consecuencias

- `libs/contracts` no puede depender de Angular, NestJS ni Drizzle: solo de zod.
- Los enums de Postgres se generan desde los enums de `libs/contracts` (una sola fuente).
- Cada cambio de contrato rompe la compilación de los dos lados en el mismo PR, que es justo lo que se busca.
