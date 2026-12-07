# `@estrella/contracts` · Contratos v1

**La única frontera entre el front y el back** (ADR 0004). Depende solo de `zod` 4: nada de Angular, Nest ni Drizzle.

La tabla de todos los endpoints, errores, configuración y filtros está en [`docs/contracts/v1.md`](../../docs/contracts/v1.md), que se genera desde acá.

## Qué hay

| Carpeta | Contenido |
| --- | --- |
| `src/common` | Primitivos (`Id`, `Cents`, `OrderCode`…), enums del dominio (fuente de los enums de Postgres), `errorCatalog` y `Problem`, paginación, `defineEndpoint` y `defineQueryCodec` |
| `src/<modulo>` | `schemas.ts` (zod), `endpoints.ts` (públicos y del cliente), `admin-endpoints.ts` (panel) y `query.ts` (filtros de la URL) |
| `src/orders/state-machine.ts`, `src/payments/state-machine.ts` | Máquinas de estados como datos, con funciones puras |
| `src/registry.ts` | `endpoints`, `allEndpoints` y `getEndpoint('orders.create')` |
| `src/examples` | Fixtures de ejemplo: `responseExamples` tiene uno por endpoint JSON |
| `src/docs/render.ts` y `scripts/generate-docs.ts` | Generan `docs/contracts/v1.md` |

Todo se importa desde `@estrella/contracts` (no hay imports profundos).

## Desde el front

```ts
import { buildPath, catalogQuery, endpoints, type EndpointResponse } from '@estrella/contracts';

const endpoint = endpoints.catalog.getProduct;
const url = buildPath(endpoint, { slug: 'vela-ejemplo-luna' }); // /api/v1/catalog/products/vela-ejemplo-luna
type Product = EndpointResponse<typeof endpoint>; // ProductDetail

// Filtros: la URL del navegador y la query de la API usan los mismos nombres.
const filters = catalogQuery.parseLenient(new URLSearchParams(location.search));
const search = catalogQuery.serialize({ ...filters, page: 2 }).toString(); // categoria=…&pagina=2
```

- **Cliente tipado:** se arma recorriendo `endpoints` (o `allEndpoints`): método, `fullPath`, `bodyKind` (`json` o `multipart`), `responseKind` (`json`, `csv` o `empty`) y `successStatus`. Los tipos salen de `EndpointParams`, `EndpointQuery`, `EndpointBodyInput` y `EndpointResponse`.
- **CSRF:** pedí `GET auth/csrf` una vez al arrancar. Angular repite la cookie `XSRF-TOKEN` en el header `X-XSRF-TOKEN` (`CSRF_COOKIE_NAME` y `CSRF_HEADER_NAME`).
- **`POST orders`** lleva el header `Idempotency-Key` (`IDEMPOTENCY_KEY_HEADER`), el mismo en cada reintento del mismo carrito.
- **Errores:** `Problem.safeParse(body)` y un mensaje es-AR por `code` (los sugeridos están en `docs/domain/errores.md`). Los campos extra están tipados por `code` (`ProblemOf<'STOCK_VERSION_CONFLICT'>`).
- **Mocks:** `responseExamples['catalog.getProduct']` y los `example*` (`exampleProductCards`, `exampleCustomerOrder`…) son datos válidos y visiblemente de ejemplo.
- **Panel:** `nextActions(order)` dice qué botones mostrar; `isRefundPending` marca el "reembolso pendiente".

## Desde el back

```ts
import { checkOrderTransition, endpoints, errorHttpStatus } from '@estrella/contracts';

const endpoint = endpoints.orders.adminTransition;
const params = endpoint.params.parse(req.params);
const body = endpoint.body.parse(req.body);
const check = checkOrderTransition(order.status, body.to, {
  actor: 'admin',
  shippingMethodKind: order.shippingMethodKind,
  trackingNumber: body.trackingNumber,
});
if (!check.allowed) throw problem(check.errorCode); // ORDER_INVALID_TRANSITION, TRACKING_NUMBER_REQUIRED…
```

- **Validación:** `params`, `query`, `headers` y `body` de cada endpoint. Las queries con filtros reciben el objeto de query del framework (`catalogQuery.schema.parse(req.query)`).
- **Errores:** un `ZodError` de entrada es `VALIDATION_FAILED` con `errors[]` por campo. El estado HTTP de cada `code` sale de `errorHttpStatus`. Un endpoint solo devuelve los códigos de su `allErrors`.
- **Respuestas:** conviene validar en los tests de integración con `endpoint.response.parse(...)`.
- **Excepciones:** si falta el header `Idempotency-Key`, la respuesta es `IDEMPOTENCY_KEY_MISSING` y no `VALIDATION_FAILED`. Un carrito vacío pasa el esquema y responde `CART_EMPTY`. Una clave de configuración desconocida responde `SETTING_KEY_UNKNOWN`.
- **Rutas estáticas antes que las de parámetro:** registrá `admin/products/search` y `admin/products/export.csv` antes que `admin/products/:id`, y `admin/stock/movements` antes que `admin/stock/:variantId/...`.
- **Enums de Postgres:** se generan desde `databaseEnums`.
- **Webhook de Mercado Pago:** no está en el registro. Su cuerpo es el de Mercado Pago y lo define el módulo `payments` (07).

## Cómo se propone un cambio

Después del merge de la v1, **los contratos no se cambian en ramas de feature** (CLAUDE.md):

1. Escribí la propuesta en `docs/contracts/proposals/NNNN-*.md` (plantilla `0000-plantilla.md`) y seguí con un tipo local en tu rama.
2. El cambio va en un PR propio, desde una rama `contracts/<tema>`.
3. Corré `pnpm nx run contracts:docs` y commiteá `docs/contracts/v1.md`. La CI verifica que esté al día.
4. Hasta salir a producción la v1 se puede cambiar; después, solo con cambios compatibles o una v2.

## Comandos

```bash
pnpm nx run contracts:test --coverage   # máquinas y serializadores con 95 % como mínimo
pnpm nx run contracts:typecheck         # también revisa los tipos de los specs
pnpm nx run contracts:docs              # regenera docs/contracts/v1.md
```
