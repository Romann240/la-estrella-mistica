# Modelo de datos

> **Diseño implementado en el 03B.** Las tablas están en Drizzle (`libs/api/<modulo>/src/schema.ts`) y las migraciones en `libs/api/db/migrations/`. Si algo cambia, se actualiza este archivo con su porqué. Los fragmentos de SQL son ilustrativos.

## Implementación (03B)

- **Cada módulo define solo sus tablas** en `libs/api/<modulo>/src/schema.ts`; `audit_events` está en `libs/api/platform`. Los enums de Postgres están en `libs/api/db` y se generan desde `databaseEnums` de `libs/contracts`. `drizzle.config.ts` junta los esquemas por glob: ningún módulo importa el esquema de otro (CLAUDE.md).
- **Las FK entre módulos** (23, todas `ON DELETE RESTRICT`) van en la migración a mano `0002_cross_module_fks.sql`. *Por qué:* protegen la integridad en la base (ADR 0002) sin acoplar el código de los módulos.
- **Migraciones, en orden:** `0000_extensions` (a mano: `unaccent`, `pg_trgm` e `immutable_unaccent`), `0001_schema` (generada con `drizzle-kit generate` y revisada: tablas, enums, `CHECK`, índices parciales, GIN y FK dentro de cada módulo), `0002_cross_module_fks` (a mano) y `0003_search_and_views` (a mano: triggers de búsqueda, índices de trigramas e `inventory_availability_v`). Los `CHECK` y los índices parciales que Drizzle 0.45 sabe generar están declarados en el esquema, así quedan en su snapshot.
- **`CHECK` agregados al implementar** (no estaban escritos abajo): `inventory_stock.version >= 0`; `media_assets` con `content_type` permitido y `width` y `height` mayores que 0; `payments_payments.amount_cents >= 0`. Un test de integración tiene un caso por cada uno de los 41 `CHECK` y falla si aparece uno sin caso.
- **Imágenes de categorías y terapias:** no tienen `alt_text` propio; la API usa el nombre de la categoría o de la terapia como texto alternativo del contrato `Image`.
- **"Dado de baja" en el panel** (`AdminCustomerSummary.deletedAt` del contrato) sale de `identity_accounts.deleted_at`; `customers_customers.anonymized_at` registra cuándo se anonimizó el perfil.
- **Seed** (`pnpm db:seed`): datos "Ejemplo ·" idempotentes con `ON CONFLICT DO NOTHING` (no pisa lo editado desde el panel). El stock inicial se registra como movimiento `adjustment` del sistema (R-STOCK-08).

## Convenciones

- **Un solo schema** (`public`). Cada tabla lleva el prefijo de su módulo; `audit_events` es transversal (ADR 0002).
- **IDs:** `uuid` con default `uuidv7()` (Postgres 18), salvo donde se indica otra PK.
- **Montos:** `bigint` en centavos, sufijo `_cents`, con `CHECK (… >= 0)`. **Cantidades de stock:** `integer`.
- **Fechas:** `timestamptz` en UTC. Toda tabla editable tiene `created_at` y `updated_at` (`NOT NULL DEFAULT now()`).
- **Enums de Postgres** generados desde los enums de `libs/contracts` (fuente única).
- **FK** con `ON DELETE RESTRICT` salvo que se indique otra cosa. Los productos, variantes, categorías y terapias **no se borran**: se desactivan (`active = false`).
- En las tablas, "null" = acepta null; todo lo demás es `NOT NULL`.

### Enums

| Enum | Valores |
| --- | --- |
| `account_kind` | `admin`, `customer` |
| `actor_type` | `admin`, `customer`, `system` |
| `one_time_code_purpose` | `email_verification`, `password_reset`, `admin_login` |
| `auth_attempt_scope` | `customer_login`, `customer_code`, `admin_code_request`, `admin_code`, `admin_second_factor`, `password_reset_request`, `tracking_lookup` |
| `movement_reason` | `adjustment`, `sale`, `return`, `breakage`, `cancellation` |
| `reservation_status` | `active`, `converted`, `released` |
| `order_status` | `pending_payment`, `paid`, `preparing`, `shipped`, `ready_for_pickup`, `delivered`, `cancelled` |
| `cancel_reason` | `expired`, `payment_rejected`, `abandoned`, `admin`, `late_payment_no_stock` |
| `payment_status` | `pending`, `in_process`, `approved`, `rejected`, `refunded`, `in_dispute` |
| `webhook_event_status` | `received`, `processed`, `failed`, `ignored` |
| `shipping_method_kind` | `pickup`, `local_delivery`, `national_shipping` |
| `therapy_modality` | `in_person`, `remote` (`A VALIDAR`) |
| `withdrawal_request_status` | `received`, `in_review`, `resolved` |

### Extensiones y funciones

- `unaccent` y `pg_trgm`.
- `immutable_unaccent(text)`: función `IMMUTABLE` que envuelve `unaccent` con el diccionario explícito; hace falta para la columna generada de búsqueda y los índices de trigramas.

## Diagrama

```mermaid
erDiagram
    identity_accounts ||--o{ identity_sessions : "tiene"
    identity_accounts ||--o{ identity_one_time_codes : "recibe"
    identity_accounts ||--o{ identity_recovery_codes : "tiene"
    identity_accounts ||--o| customers_customers : "perfil de cliente"
    customers_customers ||--o{ customers_addresses : "guarda"
    customers_customers ||--o{ customers_favorites : "marca"
    catalog_products ||--o{ customers_favorites : "es favorito"
    catalog_categories ||--o{ catalog_products : "agrupa"
    catalog_products ||--o{ catalog_product_intentions : "tiene"
    catalog_intentions ||--o{ catalog_product_intentions : "aplica a"
    catalog_products ||--|{ catalog_variants : "se vende como"
    catalog_products ||--o{ catalog_product_images : "muestra"
    media_assets ||--o{ catalog_product_images : "se usa en"
    media_assets ||--o{ therapies_therapies : "foto de"
    catalog_variants ||--|| inventory_stock : "stock"
    catalog_variants ||--o{ inventory_movements : "registra"
    catalog_variants ||--o{ inventory_reservations : "aparta"
    customers_customers ||--o{ orders_orders : "compra"
    shipping_methods ||--o{ orders_orders : "entrega"
    orders_orders ||--|{ orders_items : "contiene"
    catalog_variants ||--o{ orders_items : "vendida en"
    orders_orders ||--o{ orders_status_history : "historial"
    orders_orders ||--o{ inventory_reservations : "reserva"
    orders_orders ||--o{ inventory_movements : "mueve"
    orders_orders ||--|| payments_payments : "se cobra con"
    orders_orders ||--o{ orders_withdrawal_requests : "arrepentimiento"
    customers_customers ||--o{ orders_idempotency_keys : "usa"
    shipping_methods ||--o{ shipping_rates : "cuesta"
    identity_accounts ||--o{ audit_events : "actor"
```

`payments_webhook_events` y `settings_settings` no tienen FK.

---

## identity

### `identity_accounts`

Credenciales de admins y clientes (ADR 0007).

| Columna | Tipo | Nulo | Notas |
| --- | --- | --- | --- |
| `id` | uuid | | PK, `uuidv7()` |
| `kind` | `account_kind` | | |
| `email` | text | | Se guarda como lo escribió la persona; se compara en minúsculas |
| `email_verified_at` | timestamptz | null | Para admins se completa en el alta |
| `password_hash` | text | null | argon2id. Solo clientes |
| `totp_secret_enc` | bytea | null | Cifrado (AES-256-GCM). Solo admins |
| `totp_enabled_at` | timestamptz | null | Solo admins |
| `disabled_at` | timestamptz | null | Admin dado de baja |
| `deleted_at` | timestamptz | null | Baja de cliente (R-CUST-04) |
| `created_at`, `updated_at` | timestamptz | | |

- `UNIQUE (kind, lower(email)) WHERE deleted_at IS NULL` (R-AUTH-09).
- `CHECK (kind = 'customer' OR password_hash IS NULL)`: el admin no tiene contraseña.
- `CHECK (kind = 'admin' OR (totp_secret_enc IS NULL AND totp_enabled_at IS NULL))`.
- `CHECK (kind = 'admin' OR password_hash IS NOT NULL OR deleted_at IS NOT NULL)`: un cliente activo tiene contraseña.

### `identity_sessions`

| Columna | Tipo | Nulo | Notas |
| --- | --- | --- | --- |
| `id` | uuid | | PK |
| `account_id` | uuid | | FK `identity_accounts` `ON DELETE CASCADE` |
| `token_hash` | bytea | | SHA-256 del id de sesión de la cookie. `UNIQUE` (R-AUTH-07) |
| `kind` | `account_kind` | | Copia del tipo, para validar sin join |
| `expires_at` | timestamptz | | Cliente: se desliza a 30 días con el uso. Admin: fija a 12 h |
| `last_seen_at` | timestamptz | | |
| `revoked_at` | timestamptz | null | |
| `ip` | inet | null | |
| `user_agent` | text | null | |
| `created_at` | timestamptz | | |

- Índices: `(account_id)`, `(expires_at)`.

### `identity_one_time_codes`

| Columna | Tipo | Nulo | Notas |
| --- | --- | --- | --- |
| `id` | uuid | | PK |
| `account_id` | uuid | | FK `identity_accounts` `ON DELETE CASCADE` |
| `purpose` | `one_time_code_purpose` | | |
| `code_hash` | text | | Hash del código de 6 dígitos |
| `expires_at` | timestamptz | | `created_at + 15 min` |
| `attempts` | integer | | Default 0. `CHECK (attempts BETWEEN 0 AND 5)` |
| `consumed_at` | timestamptz | null | Usado con éxito |
| `invalidated_at` | timestamptz | null | Reemplazado por uno nuevo o agotado |
| `created_at` | timestamptz | | |

- `UNIQUE (account_id, purpose) WHERE consumed_at IS NULL AND invalidated_at IS NULL`: un solo código vigente por propósito (R-AUTH-02).

### `identity_recovery_codes`

| Columna | Tipo | Nulo | Notas |
| --- | --- | --- | --- |
| `id` | uuid | | PK |
| `account_id` | uuid | | FK `identity_accounts` `ON DELETE CASCADE` |
| `code_hash` | text | | |
| `used_at` | timestamptz | null | |
| `created_at` | timestamptz | | |

- Índice `(account_id) WHERE used_at IS NULL`. Regenerar los códigos borra los anteriores.

### `identity_auth_attempts`

| Columna | Tipo | Nulo | Notas |
| --- | --- | --- | --- |
| `id` | uuid | | PK |
| `scope` | `auth_attempt_scope` | | |
| `subject` | text | | Email en minúsculas, o token de seguimiento hasheado |
| `ip` | inet | null | |
| `succeeded` | boolean | | |
| `created_at` | timestamptz | | |

- Índices: `(scope, subject, created_at)`, `(scope, ip, created_at)`.
- Se purga periódicamente (A COMPLETAR EN EL 08). Los límites y ventanas están en [limites-de-intentos.md](limites-de-intentos.md).

## customers

### `customers_customers`

| Columna | Tipo | Nulo | Notas |
| --- | --- | --- | --- |
| `account_id` | uuid | | PK y FK `identity_accounts` (mismo id que la cuenta) |
| `full_name` | text | | |
| `phone` | text | | Formato libre validado por el servidor |
| `anonymized_at` | timestamptz | null | Baja de la cuenta (R-CUST-04) |
| `created_at`, `updated_at` | timestamptz | | |

### `customers_addresses`

| Columna | Tipo | Nulo | Notas |
| --- | --- | --- | --- |
| `id` | uuid | | PK |
| `customer_id` | uuid | | FK `customers_customers` `ON DELETE CASCADE` |
| `recipient_name` | text | | |
| `street` | text | | |
| `street_number` | text | | |
| `unit` | text | null | Piso y departamento |
| `city` | text | | |
| `province_code` | text | | ISO 3166-2:AR. `CHECK (province_code ~ '^AR-[A-HJ-NP-Z]$')`: las 24 provincias (no existen `AR-I` ni `AR-O`; coincide con `ProvinceCode` de los contratos) |
| `postal_code` | text | | |
| `notes` | text | null | Indicaciones para la entrega |
| `is_default` | boolean | | |
| `created_at`, `updated_at` | timestamptz | | |

- `UNIQUE (customer_id) WHERE is_default`: una sola dirección principal.

### `customers_favorites`

| Columna | Tipo | Nulo | Notas |
| --- | --- | --- | --- |
| `customer_id` | uuid | | FK `customers_customers` `ON DELETE CASCADE` |
| `product_id` | uuid | | FK `catalog_products` |
| `created_at` | timestamptz | | |

- PK `(customer_id, product_id)`.

## catalog

### `catalog_categories`

| Columna | Tipo | Nulo | Notas |
| --- | --- | --- | --- |
| `id` | uuid | | PK |
| `slug` | text | | `UNIQUE` |
| `name` | text | | Las categorías reales son `A VALIDAR` |
| `position` | integer | | Orden en el inicio y en los filtros |
| `image_asset_id` | uuid | null | FK `media_assets`. Foto de la card de colección |
| `active` | boolean | | |
| `created_at`, `updated_at` | timestamptz | | |

### `catalog_intentions`

| Columna | Tipo | Nulo | Notas |
| --- | --- | --- | --- |
| `id` | uuid | | PK |
| `slug` | text | | `UNIQUE` |
| `name` | text | | `A VALIDAR` |
| `position` | integer | | |
| `active` | boolean | | |
| `created_at`, `updated_at` | timestamptz | | |

### `catalog_products`

| Columna | Tipo | Nulo | Notas |
| --- | --- | --- | --- |
| `id` | uuid | | PK |
| `slug` | text | | `UNIQUE` (R-CAT-04) |
| `name` | text | | |
| `category_id` | uuid | | FK `catalog_categories` (R-CAT-05) |
| `description` | text | | |
| `usage_instructions` | text | null | Modo de uso |
| `safety_warnings` | text | null | Advertencias de seguridad |
| `attribute_axes` | jsonb | | Array de strings, por ejemplo `["Aroma","Tamaño"]`. Default `'[]'`. `CHECK (jsonb_typeof(attribute_axes) = 'array')` |
| `pickup_only` | boolean | | Default `false` |
| `featured_rank` | integer | null | `CHECK (featured_rank > 0)`. Null = no destacado |
| `active` | boolean | | Default `false` hasta que se publica |
| `search_category` | text | | Default `''`. Copia del nombre de la categoría, mantenida por triggers |
| `search_attributes` | text | | Default `''`. Valores de atributos de las variantes activas, sin repetir, mantenidos por triggers |
| `search_vector` | tsvector | | `GENERATED ALWAYS AS (…) STORED`, configuración `spanish` con `immutable_unaccent`: `name` peso A; `search_category` y `search_attributes` peso B; `description` peso C |
| `created_at`, `updated_at` | timestamptz | | |

- `UNIQUE (featured_rank) WHERE featured_rank IS NOT NULL` (R-CAT-06).
- Índices: **GIN `(search_vector)`** (búsqueda); GIN `(immutable_unaccent(lower(name)) gin_trgm_ops)` (búsqueda por parecido y buscador del panel); `(category_id)`; `(active, created_at DESC)` (orden por novedades); `(featured_rank) WHERE featured_rank IS NOT NULL`.
- La categoría y los atributos viven en otras tablas y la columna generada no puede leerlos: se copian a `search_category` y `search_attributes` con **triggers** (al crear el producto o cambiarle la categoría, al renombrar la categoría y al cambiar variantes). *Por qué triggers y no la API:* quedan al día aunque se escriba desde el seed o con SQL directo. Se consulta con `search_vector @@ websearch_to_tsquery('spanish', immutable_unaccent(:q))`.

### `catalog_product_intentions`

| Columna | Tipo | Nulo | Notas |
| --- | --- | --- | --- |
| `product_id` | uuid | | FK `catalog_products` `ON DELETE CASCADE` |
| `intention_id` | uuid | | FK `catalog_intentions` |

- PK `(product_id, intention_id)`. Índice `(intention_id)`.

### `catalog_variants`

| Columna | Tipo | Nulo | Notas |
| --- | --- | --- | --- |
| `id` | uuid | | PK |
| `product_id` | uuid | | FK `catalog_products` |
| `sku` | text | | `UNIQUE` (R-CAT-03). Formato `A VALIDAR` |
| `attributes` | jsonb | | Objeto, por ejemplo `{"Aroma":"Lavanda"}`. Default `'{}'`. `CHECK (jsonb_typeof(attributes) = 'object')` |
| `price_cents` | bigint | | `CHECK (price_cents >= 0)` |
| `position` | integer | | Orden de las variantes en la ficha |
| `active` | boolean | | |
| `created_at`, `updated_at` | timestamptz | | |

- `UNIQUE (product_id, attributes)` (R-CAT-02). `jsonb` normaliza el orden de las claves, así que `{"a":1,"b":2}` y `{"b":2,"a":1}` chocan.
- Índices: **GIN `(attributes jsonb_path_ops)`** (filtro por atributo, por ejemplo aroma); `(product_id)`.
- Que las claves de `attributes` sean exactamente `attribute_axes` del producto lo valida el servidor (R-CAT-01).

### `catalog_product_images`

| Columna | Tipo | Nulo | Notas |
| --- | --- | --- | --- |
| `id` | uuid | | PK |
| `product_id` | uuid | | FK `catalog_products` `ON DELETE CASCADE` |
| `asset_id` | uuid | | FK `media_assets` |
| `position` | integer | | La 0 es la principal |
| `alt_text` | text | | |

- `UNIQUE (product_id, position)`.

## media

### `media_assets`

| Columna | Tipo | Nulo | Notas |
| --- | --- | --- | --- |
| `id` | uuid | | PK |
| `storage_key` | text | | `UNIQUE`. Clave del original en el almacenamiento |
| `content_type` | text | | `image/jpeg`, `image/png` o `image/webp` (`MEDIA_TYPE_NOT_ALLOWED`) |
| `byte_size` | bigint | | `CHECK (byte_size > 0)`. Tope en settings o en el código (`MEDIA_TOO_LARGE`), A COMPLETAR EN EL 05 |
| `width`, `height` | integer | | |
| `renditions` | jsonb | | Versiones redimensionadas (WebP o AVIF) con su ancho y su clave |
| `uploaded_by_account_id` | uuid | | FK `identity_accounts` |
| `created_at` | timestamptz | | |

## inventory

### `inventory_stock`

| Columna | Tipo | Nulo | Notas |
| --- | --- | --- | --- |
| `variant_id` | uuid | | PK y FK `catalog_variants` (R-STOCK-02) |
| `on_hand` | integer | | Default 0 |
| `reserved` | integer | | Default 0 |
| `version` | integer | | Default 0. Sube con cada cambio (R-STOCK-07) |
| `updated_at` | timestamptz | | |

- `CHECK (on_hand >= 0 AND reserved >= 0 AND reserved <= on_hand)` (R-STOCK-03).

```sql
-- Ilustrativo: edición del admin (R-STOCK-05 y R-STOCK-06)
UPDATE inventory_stock
   SET on_hand = :nuevo, version = version + 1, updated_at = now()
 WHERE variant_id = :id AND version = :esperada AND :nuevo >= reserved
RETURNING on_hand, reserved, version;
-- Sin filas: se relee. Si version <> :esperada → STOCK_VERSION_CONFLICT (409).
-- Si no → STOCK_BELOW_RESERVED con el reserved actual.

-- Ilustrativo: reserva (R-STOCK-10)
UPDATE inventory_stock
   SET reserved = reserved + :q, version = version + 1, updated_at = now()
 WHERE variant_id = :id AND on_hand - reserved >= :q;
```

### `inventory_availability_v` (vista)

`SELECT variant_id, on_hand, reserved, on_hand - reserved AS available, version FROM inventory_stock` (R-STOCK-04).

### `inventory_movements`

| Columna | Tipo | Nulo | Notas |
| --- | --- | --- | --- |
| `id` | uuid | | PK |
| `variant_id` | uuid | | FK `catalog_variants` |
| `reason` | `movement_reason` | | |
| `quantity_before` | integer | | `CHECK (quantity_before >= 0)` |
| `quantity_after` | integer | | `CHECK (quantity_after >= 0)` |
| `delta` | integer | | `CHECK (delta <> 0 AND quantity_after = quantity_before + delta)` |
| `actor_type` | `actor_type` | | |
| `actor_account_id` | uuid | null | FK `identity_accounts`. `CHECK ((actor_type = 'system') = (actor_account_id IS NULL))` |
| `order_id` | uuid | null | FK `orders_orders`. `CHECK (reason NOT IN ('sale','cancellation') OR order_id IS NOT NULL)` |
| `note` | text | null | |
| `created_at` | timestamptz | | |

- Índices: `(variant_id, created_at DESC)` (historial), `(order_id)`.
- Es solo de inserción: no se actualiza ni se borra.

### `inventory_reservations`

| Columna | Tipo | Nulo | Notas |
| --- | --- | --- | --- |
| `id` | uuid | | PK |
| `order_id` | uuid | | FK `orders_orders` |
| `variant_id` | uuid | | FK `catalog_variants` |
| `quantity` | integer | | `CHECK (quantity > 0)` |
| `status` | `reservation_status` | | |
| `expires_at` | timestamptz | | El del pedido |
| `converted_at` | timestamptz | null | |
| `released_at` | timestamptz | null | |
| `created_at` | timestamptz | | |

- `UNIQUE (order_id, variant_id) WHERE status = 'active'` (R-STOCK-12).
- `CHECK ((status = 'converted') = (converted_at IS NOT NULL))` y `CHECK ((status = 'released') = (released_at IS NOT NULL))`.
- Índices: `(expires_at) WHERE status = 'active'` (barrido), `(variant_id) WHERE status = 'active'` (reservas activas a la vista en el panel).

## orders

### `orders_orders`

| Columna | Tipo | Nulo | Notas |
| --- | --- | --- | --- |
| `id` | uuid | | PK. Es el `external_reference` de Mercado Pago |
| `code` | text | | `UNIQUE`. `CHECK (code ~ '^EM-[0-9A-HJKMNP-TV-Z]{6}$')` (R-ORDER-11) |
| `tracking_token` | text | | `UNIQUE`. 128 bits en base64url (22 caracteres) |
| `customer_id` | uuid | | FK `customers_customers` |
| `status` | `order_status` | | |
| `cancel_reason` | `cancel_reason` | null | `CHECK ((status = 'cancelled') = (cancel_reason IS NOT NULL))` (R-ORDER-20) |
| `customer_name` | text | | Copia (R-ORDER-07) |
| `customer_email` | text | | Copia |
| `customer_phone` | text | | Copia |
| `shipping_method_id` | uuid | | FK `shipping_methods` |
| `shipping_method_kind` | `shipping_method_kind` | | Copia |
| `shipping_method_name` | text | | Copia |
| `shipping_address` | jsonb | null | Copia de la dirección (mismas claves que `customers_addresses`). `CHECK ((shipping_method_kind = 'pickup') = (shipping_address IS NULL))` |
| `subtotal_cents` | bigint | | `CHECK (>= 0)` |
| `shipping_cents` | bigint | | `CHECK (>= 0)` |
| `total_cents` | bigint | | `CHECK (total_cents = subtotal_cents + shipping_cents)` (R-ORDER-06) |
| `currency` | char(3) | | Default `'ARS'`. `CHECK (currency = 'ARS')` |
| `tracking_number` | text | null | `CHECK (status NOT IN ('shipped','delivered') OR shipping_method_kind <> 'national_shipping' OR tracking_number IS NOT NULL)` (R-ORDER-21) |
| `expires_at` | timestamptz | | Vence la reserva y la preferencia |
| `paid_at`, `shipped_at`, `delivered_at`, `cancelled_at` | timestamptz | null | |
| `created_at`, `updated_at` | timestamptz | | |

- `CHECK (status <> 'shipped' OR shipping_method_kind <> 'pickup')` y `CHECK (status <> 'ready_for_pickup' OR shipping_method_kind = 'pickup')` (R-ORDER-03).
- Índices: `(customer_id, created_at DESC)` (mis pedidos); `(status, created_at DESC)` (panel); `(expires_at) WHERE status = 'pending_payment'` (barrido); `(lower(customer_email))`; GIN `(immutable_unaccent(lower(customer_name)) gin_trgm_ops)` (búsqueda del panel por nombre).

### `orders_items`

| Columna | Tipo | Nulo | Notas |
| --- | --- | --- | --- |
| `id` | uuid | | PK |
| `order_id` | uuid | | FK `orders_orders` `ON DELETE CASCADE` |
| `variant_id` | uuid | | FK `catalog_variants` |
| `product_id` | uuid | | FK `catalog_products` |
| `product_name` | text | | Copia |
| `variant_label` | text | | Copia ("Lavanda · 50 g"; vacío si el producto no tiene ejes) |
| `sku` | text | | Copia |
| `unit_price_cents` | bigint | | Copia. `CHECK (>= 0)` |
| `quantity` | integer | | `CHECK (quantity > 0)` |
| `line_total_cents` | bigint | | `CHECK (line_total_cents = unit_price_cents * quantity)` |

- `UNIQUE (order_id, variant_id)`.

### `orders_status_history`

| Columna | Tipo | Nulo | Notas |
| --- | --- | --- | --- |
| `id` | uuid | | PK |
| `order_id` | uuid | | FK `orders_orders` `ON DELETE CASCADE` |
| `from_status` | `order_status` | null | Null en la creación |
| `to_status` | `order_status` | | |
| `cancel_reason` | `cancel_reason` | null | |
| `actor_type` | `actor_type` | | |
| `actor_account_id` | uuid | null | FK `identity_accounts` |
| `note` | text | null | Obligatoria en la cancelación del admin |
| `created_at` | timestamptz | | |

- Índice `(order_id, created_at)`. Solo de inserción.

### `orders_idempotency_keys`

| Columna | Tipo | Nulo | Notas |
| --- | --- | --- | --- |
| `customer_id` | uuid | | FK `customers_customers` |
| `key` | text | | `CHECK (length(key) BETWEEN 8 AND 255)` |
| `request_hash` | bytea | | SHA-256 del cuerpo canonicalizado |
| `response_status` | integer | null | Null mientras se procesa |
| `response_body` | jsonb | null | |
| `order_id` | uuid | null | FK `orders_orders` |
| `created_at` | timestamptz | | |
| `expires_at` | timestamptz | | `created_at + 24 h` |

- PK `(customer_id, key)` (R-ORDER-08). Índice `(expires_at)` para la purga.

### `orders_withdrawal_requests`

Botón de arrepentimiento (R-LEGAL-02). Lo que exige la normativa es `A VALIDAR`.

| Columna | Tipo | Nulo | Notas |
| --- | --- | --- | --- |
| `id` | uuid | | PK |
| `order_id` | uuid | null | FK `orders_orders`, si el código coincide |
| `order_code` | text | | Lo que escribió la persona |
| `full_name` | text | | |
| `email` | text | | |
| `phone` | text | null | |
| `message` | text | null | |
| `status` | `withdrawal_request_status` | | |
| `resolved_at` | timestamptz | null | |
| `resolved_by_account_id` | uuid | null | FK `identity_accounts` |
| `created_at`, `updated_at` | timestamptz | | |

- Índice `(status, created_at DESC)`.

## payments

### `payments_payments`

Un pago por pedido (R-PAY-03).

| Columna | Tipo | Nulo | Notas |
| --- | --- | --- | --- |
| `id` | uuid | | PK |
| `order_id` | uuid | | FK `orders_orders`. `UNIQUE` |
| `provider` | text | | Default `'mercadopago'` |
| `preference_id` | text | null | `UNIQUE`. Id de la preferencia |
| `provider_payment_id` | text | null | Id del último pago relevante en Mercado Pago |
| `status` | `payment_status` | | |
| `provider_status` | text | null | Estado crudo de Mercado Pago, para diagnóstico |
| `provider_status_detail` | text | null | |
| `amount_cents` | bigint | null | Lo que informó Mercado Pago. `CHECK (>= 0)` |
| `currency` | char(3) | null | Lo que informó Mercado Pago |
| `approved_at` | timestamptz | null | |
| `refunded_at` | timestamptz | null | `CHECK ((status = 'refunded') = (refunded_at IS NOT NULL))` |
| `refunded_by_account_id` | uuid | null | FK `identity_accounts`. Null si el reembolso lo informó Mercado Pago (P7) |
| `refund_note` | text | null | |
| `refund_reference` | text | null | Referencia del reembolso en Mercado Pago |
| `created_at`, `updated_at` | timestamptz | | |

- Índices: `(status)`; `(provider_payment_id)`.
- "Reembolso pendiente" = `orders_orders.status = 'cancelled' AND payments_payments.status = 'approved'`.

### `payments_webhook_events`

| Columna | Tipo | Nulo | Notas |
| --- | --- | --- | --- |
| `id` | uuid | | PK |
| `provider` | text | | |
| `event_key` | text | | Clave de deduplicación (por ejemplo, el id de la notificación). A verificar en el 07 |
| `topic` | text | | Tipo de notificación (`payment`, …) |
| `resource_id` | text | | Id del pago notificado |
| `payload` | jsonb | | El cuerpo recibido, solo para diagnóstico: **nunca se le cree** (R-PAY-06) |
| `status` | `webhook_event_status` | | |
| `attempts` | integer | | Default 0 |
| `last_error` | text | null | |
| `received_at` | timestamptz | | |
| `processed_at` | timestamptz | null | |

- `UNIQUE (provider, event_key)` (R-PAY-07).
- Índice `(received_at) WHERE status = 'failed'` (reintento cada 10 minutos).
- Los webhooks con firma inválida **no se guardan** (R-PAY-05); solo quedan en el log.

## shipping

### `shipping_methods`

| Columna | Tipo | Nulo | Notas |
| --- | --- | --- | --- |
| `id` | uuid | | PK |
| `kind` | `shipping_method_kind` | | `UNIQUE` en la Fase 1 (un método por tipo) |
| `name` | text | | Nombre para mostrar (`A VALIDAR`) |
| `description` | text | null | Plazos, horarios de retiro (`A VALIDAR`) |
| `active` | boolean | | |
| `position` | integer | | |
| `created_at`, `updated_at` | timestamptz | | |

### `shipping_rates`

| Columna | Tipo | Nulo | Notas |
| --- | --- | --- | --- |
| `id` | uuid | | PK |
| `method_id` | uuid | | FK `shipping_methods` |
| `zone_code` | text | | Provincia, ISO 3166-2:AR. `CHECK (zone_code ~ '^AR-[A-HJ-NP-Z]$')` |
| `cost_cents` | bigint | | `CHECK (cost_cents >= 0)`. `A VALIDAR` |
| `active` | boolean | | |
| `created_at`, `updated_at` | timestamptz | | |

- `UNIQUE (method_id, zone_code)`.
- El retiro (`pickup`) no tiene tarifas: cuesta 0.

## therapies

### `therapies_therapies`

| Columna | Tipo | Nulo | Notas |
| --- | --- | --- | --- |
| `id` | uuid | | PK |
| `slug` | text | | `UNIQUE` |
| `name` | text | | `A VALIDAR` |
| `summary` | text | | |
| `description` | text | | Sin promesas de salud (R-THER-02) |
| `duration_minutes` | integer | null | `CHECK (duration_minutes > 0)` |
| `modalities` | `therapy_modality[]` | | `CHECK (cardinality(modalities) > 0)` |
| `reference_price_cents` | bigint | null | `CHECK (>= 0)`. Orientativo |
| `image_asset_id` | uuid | null | FK `media_assets` |
| `position` | integer | | |
| `active` | boolean | | |
| `created_at`, `updated_at` | timestamptz | | |

## settings

### `settings_settings`

| Columna | Tipo | Nulo | Notas |
| --- | --- | --- | --- |
| `key` | text | | PK |
| `value` | jsonb | | Validado contra el esquema de la clave en `libs/contracts`. Un `A VALIDAR` es JSON `null` |
| `updated_at` | timestamptz | | |
| `updated_by_account_id` | uuid | null | FK `identity_accounts` |

Claves iniciales (el esquema exacto de cada una está en `libs/contracts/src/settings/schemas.ts`):

| Clave | Contenido | Default del seed | Pública |
| --- | --- | --- | --- |
| `store.name` | Nombre de la tienda | "La Estrella Mística" | Sí |
| `store.whatsapp` | Número de WhatsApp en formato internacional | `null` (`A VALIDAR`) | Sí |
| `store.legal` | Razón social, CUIT, dirección, email de contacto | `null` (`A VALIDAR`) | Sí |
| `inventory.reservation_minutes` | Duración de la reserva y de la preferencia | 30 | No |
| `inventory.low_stock_threshold` | Umbral de poco stock | 3 (`A VALIDAR`) | Sí |

Los métodos de envío habilitados del subconjunto público salen de `shipping_methods` (R-SET-01).

## Transversal

### `audit_events`

| Columna | Tipo | Nulo | Notas |
| --- | --- | --- | --- |
| `id` | uuid | | PK |
| `actor_type` | `actor_type` | | |
| `actor_account_id` | uuid | null | FK `identity_accounts` |
| `entity_type` | text | | `product`, `variant`, `category`, `intention`, `setting`, `shipping_method`, `shipping_rate`, `therapy`, `admin`, `payment`… |
| `entity_id` | text | | |
| `action` | text | | `created`, `updated`, `deactivated`, `refund_registered`, `totp_reset`… |
| `changes` | jsonb | null | Antes y después de los campos que cambiaron |
| `ip` | inet | null | |
| `created_at` | timestamptz | | |

- Índices: `(entity_type, entity_id, created_at DESC)`, `(actor_account_id, created_at DESC)`.
- Solo de inserción.

## Lista de tablas

| Módulo | Tablas |
| --- | --- |
| identity | `identity_accounts`, `identity_sessions`, `identity_one_time_codes`, `identity_recovery_codes`, `identity_auth_attempts` |
| customers | `customers_customers`, `customers_addresses`, `customers_favorites` |
| catalog | `catalog_categories`, `catalog_intentions`, `catalog_products`, `catalog_product_intentions`, `catalog_variants`, `catalog_product_images` |
| media | `media_assets` |
| inventory | `inventory_stock`, `inventory_movements`, `inventory_reservations` (+ vista `inventory_availability_v`) |
| orders | `orders_orders`, `orders_items`, `orders_status_history`, `orders_idempotency_keys`, `orders_withdrawal_requests` |
| payments | `payments_payments`, `payments_webhook_events` |
| shipping | `shipping_methods`, `shipping_rates` |
| therapies | `therapies_therapies` |
| settings | `settings_settings` |
| transversal | `audit_events` |
