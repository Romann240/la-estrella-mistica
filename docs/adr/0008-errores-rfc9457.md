# 0008 · Errores RFC 9457 con `code` estable

- **Estado:** aceptada
- **Fecha:** 2026-12-03
- **Catálogo:** [`../domain/errores.md`](../domain/errores.md)

## Contexto

El front tiene que reaccionar distinto a cada error (por ejemplo, ante `STOCK_INSUFFICIENT` mostrar qué líneas no alcanzan, ante `PICKUP_ONLY_PRODUCT` ofrecer retiro) y mostrar un mensaje es-AR claro. Los textos del servidor no son una base estable para eso.

## Decisión

- Todas las respuestas de error usan `application/problem+json` (RFC 9457) con:
  - `type`, `title`, `status` y `detail` del estándar;
  - **`code`:** identificador estable en `SCREAMING_SNAKE_CASE`;
  - campos extra tipados por `code` cuando hace falta (por ejemplo `currentOnHand` y `currentVersion` en `STOCK_VERSION_CONFLICT`).
- `ErrorCode` es un **enum cerrado** en `libs/contracts`, con su estado HTTP. Cada endpoint declara los `code` que puede devolver.
- El catálogo se **documenta** en `docs/domain/errores.md` (prompt 01) y se **implementa** en `libs/contracts` (`errorCatalog` y `problemSchemas`, desde el 03A).
- Los errores no previstos devuelven 500 `INTERNAL_ERROR`, sin stack ni detalles internos.
- El front tiene un mensaje es-AR por `code`, con el tono de la marca: qué pasó y qué hacer.
- Las **advertencias** que no bloquean (como `THERAPY_HEALTH_CLAIM_WARNING`) no son errores: viajan en un campo `warnings` de una respuesta exitosa.

## Alternativas descartadas

- **Formato propio (`{ error: "..." }`):** reinventa un estándar que ya existe.
- **Solo el estado HTTP:** no alcanza para distinguir dos 409 o dos 422 distintos.
- **Mensajes del servidor mostrados tal cual:** acopla la UI al back y mezcla tonos.

## Consecuencias

- Agregar un `code` es un cambio de contrato (va por `contracts/<tema>`).
- Un `code` nunca se renombra ni se reutiliza con otro significado.
