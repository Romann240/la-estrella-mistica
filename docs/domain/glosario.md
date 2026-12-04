# Glosario

Cada término del dominio en español, su definición en una línea y su identificador en inglés (D1). En SQL va en `snake_case`; en TypeScript, en `camelCase` (por ejemplo `on_hand` ↔ `onHand`). Los valores de enum se escriben igual en los dos lados.

## Catálogo

| Término | Definición | Identificador |
| --- | --- | --- |
| Producto | Lo que se publica en la tienda: nombre, fotos, descripción, categoría, intenciones y variantes | `product` · `catalog_products` |
| Variante | Combinación vendible de un producto (por ejemplo, aroma lavanda en 50 g). Tiene precio, SKU y stock | `variant` · `catalog_variants` |
| Eje de atributo | Dimensión en la que varía un producto, declarada en el producto (por ejemplo "Aroma", "Tamaño") | `attributeAxes` · `attribute_axes` |
| Atributos de la variante | Los valores de la variante para cada eje (`{"Aroma":"Lavanda"}`) | `attributes` |
| Etiqueta de la variante | Texto para mostrar armado con los valores de los atributos ("Lavanda · 50 g") | `variantLabel` · `variant_label` |
| SKU | Código interno de la variante, único. Formato `A VALIDAR` | `sku` |
| Categoría | Agrupación principal del catálogo; un producto tiene una sola | `category` · `catalog_categories` |
| Intención (propósito) | Para qué sirve el producto (limpieza, protección…); un producto puede tener varias | `intention` · `catalog_intentions` |
| Colección | En la UI, una categoría mostrada como card en el inicio | `category` (no hay entidad aparte) |
| Destacado | Producto con `featured_rank` no nulo; se ordena por ese valor | `featuredRank` · `featured_rank` |
| Spotlight | El destacado con el menor `featured_rank`; va en grande en el inicio | derivado de `featured_rank` |
| Activo | El producto o la variante se ve y se puede comprar | `active` |
| Solo retiro | Producto que no se puede enviar; solo se retira en el local | `pickupOnly` · `pickup_only` |
| Modo de uso | Texto propio del producto sobre cómo usarlo | `usageInstructions` · `usage_instructions` |
| Advertencias de seguridad | Campo propio del producto con precauciones de uso | `safetyWarnings` · `safety_warnings` |
| Precio | Precio final con impuestos de una variante, en centavos | `priceCents` · `price_cents` |

## Stock

| Término | Definición | Identificador |
| --- | --- | --- |
| Stock (físico) | Unidades que hay de verdad en el local | `onHand` · `on_hand` |
| Reservado | Unidades apartadas por pedidos pendientes de pago | `reserved` |
| Disponible | Lo que se puede vender y lo que ve el cliente ("Quedan N"): `on_hand - reserved` | `available` |
| Versión | Contador que sube con cada cambio de la fila de stock; sirve para detectar ediciones concurrentes | `version` |
| Poco stock | Disponible mayor que 0 y menor o igual al umbral configurable | `lowStockThreshold` · setting `inventory.low_stock_threshold` |
| Sin stock | Disponible igual a 0 | `available = 0` |
| Movimiento | Registro de un cambio de `on_hand`: antes, después, delta, motivo, actor, pedido y fecha | `movement` · `inventory_movements` |
| Motivo del movimiento | Por qué cambió el stock físico | `movementReason`: `adjustment` (ajuste), `sale` (venta), `return` (devolución), `breakage` (rotura), `cancellation` (cancelación) |
| Reserva | Unidades de una variante apartadas para un pedido hasta `expires_at` | `reservation` · `inventory_reservations` |
| Estado de la reserva | `active` (vigente), `converted` (se volvió venta), `released` (se liberó) | `reservationStatus` |
| Convertir una reserva | Al aprobarse el pago: baja `on_hand` y `reserved` y se registra una venta | `convert` |
| Liberar una reserva | Baja solo `reserved`; no es un movimiento | `release` |

## Pedidos

| Término | Definición | Identificador |
| --- | --- | --- |
| Pedido | Compra de un cliente: líneas, entrega, montos y copia de sus datos | `order` · `orders_orders` |
| Línea del pedido | Una variante con cantidad y la copia de nombre, etiqueta, SKU y precio unitario | `orderItem` · `orders_items` |
| Código del pedido | Identificador corto para mostrar: `EM-` + 6 caracteres Crockford base32 (por ejemplo `EM-7K2Q9D`) | `code` |
| Token de seguimiento | 128 bits aleatorios en base64url para el link público de seguimiento | `trackingToken` · `tracking_token` |
| Número de seguimiento | El que da el correo o el envío local; lo carga el admin al despachar | `trackingNumber` · `tracking_number` |
| Estado del pedido | Ver [maquina-de-estados.md](maquina-de-estados.md) | `orderStatus` |
| Pendiente de pago | Pedido creado con stock reservado, esperando el pago | `pending_payment` |
| Pagado | El pago se aprobó y la reserva se convirtió en venta | `paid` |
| En preparación | El admin está armando el pedido | `preparing` |
| Enviado | Despachado por envío local o por correo | `shipped` |
| Listo para retirar | Esperando que el cliente lo retire en el local | `ready_for_pickup` |
| Entregado | El cliente lo recibió o lo retiró | `delivered` |
| Cancelado | El pedido no sigue; el motivo dice por qué | `cancelled` |
| Motivo de cancelación | `expired` (vencido), `payment_rejected` (pago rechazado), `abandoned` (abandonado por el cliente), `admin` (cancelado por el admin), `late_payment_no_stock` (pago tardío sin stock) | `cancelReason` · `cancel_reason` |
| Vencimiento del pedido | Momento en que vencen la reserva y la preferencia de pago (30 minutos desde la creación) | `expiresAt` · `expires_at` |
| Clave de idempotencia | Header que manda el cliente al crear un pedido para que un reintento no duplique | `Idempotency-Key` · `orders_idempotency_keys` |
| Historial de estados | Registro de cada cambio de estado del pedido, con actor y fecha | `orders_status_history` |
| Solicitud de arrepentimiento | Pedido del cliente de revocar una compra (botón de arrepentimiento) | `withdrawalRequest` · `orders_withdrawal_requests` |
| Devolución | Producto que vuelve después de entregado; es un ajuste de stock con motivo `return`, fuera de la máquina | movimiento `return` |
| Subtotal, envío, total | Suma de las líneas, costo de envío y total a pagar, en centavos | `subtotalCents`, `shippingCents`, `totalCents` |
| Iniciar el pago | Para el cliente, tocar "Pagar". Para el sistema, crear el pedido con reserva y la preferencia. Es el mismo momento | `createOrder` |

## Pagos

| Término | Definición | Identificador |
| --- | --- | --- |
| Pago | El cobro de un pedido; hay uno por pedido | `payment` · `payments_payments` |
| Estado del pago | `pending` (pendiente, todavía sin pago en Mercado Pago), `in_process` (en proceso), `approved` (aprobado), `rejected` (rechazado), `refunded` (reembolsado), `in_dispute` (en disputa) | `paymentStatus` |
| Preferencia | Lo que se crea en Mercado Pago para redirigir al cliente a pagar | `preference` · `preference_id` |
| Referencia externa | El id de nuestro pedido, que viaja a Mercado Pago | `external_reference` |
| Webhook | Notificación de Mercado Pago a nuestra API cuando cambia un pago | `webhook` · `payments_webhook_events` |
| Conciliación | Consulta a Mercado Pago para aplicar el último estado de un pago, por si un webhook se perdió | `reconcile` |
| Barrido | Tarea programada que vence pedidos y concilia, protegida con `pg_try_advisory_lock` | `sweep` |
| Pago tardío | Pago aprobado después de que se liberó la reserva | `late payment` |
| Reembolso pendiente | Pedido `cancelled` con el pago `approved`: hay que devolver la plata | `refund pending` (derivado) |
| Reembolso | Devolución hecha a mano desde Mercado Pago y registrada en el panel | `refund` |
| Medios al instante | Tarjeta de crédito, débito y dinero en cuenta. Se excluyen efectivo (`ticket`) y cajero (`atm`) | `excluded_payment_types` |

## Envíos

| Término | Definición | Identificador |
| --- | --- | --- |
| Método de entrega | Retiro en el local, envío local o correo a todo el país | `shippingMethod` · `shipping_methods`. `kind`: `pickup`, `local_delivery`, `national_shipping` |
| Zona | En la Fase 1, la provincia, con su código ISO 3166-2:AR (`AR-B`, `AR-C`…) | `zoneCode` · `zone_code` |
| Tarifa | Costo de un método en una zona, en centavos | `shippingRate` · `shipping_rates` |
| Cotización | Cálculo del costo de envío que hace el servidor antes de pagar | `quote` |

## Cuentas y acceso

| Término | Definición | Identificador |
| --- | --- | --- |
| Cuenta | Credenciales de una persona que entra al sistema; es de admin o de cliente | `account` · `identity_accounts`. `kind`: `admin`, `customer` |
| Visitante | Quien navega sin sesión; puede armar el carrito | `guest` |
| Cliente | Persona con cuenta de tipo `customer` | `customer` · `customers_customers` |
| Admin | Persona con cuenta de tipo `admin`; puede haber varios | `admin` |
| Email verificado | El cliente confirmó su email con un código; hace falta para comprar | `emailVerifiedAt` · `email_verified_at` |
| Código de un solo uso | 6 dígitos por email, vence a los 15 minutos y admite 5 intentos | `oneTimeCode` · `identity_one_time_codes`. `purpose`: `email_verification`, `password_reset`, `admin_login` |
| TOTP | Código de la app autenticadora; segundo factor obligatorio del admin | `totp` |
| Código de recuperación | Uno de los 10 códigos de un solo uso para entrar sin TOTP | `recoveryCode` · `identity_recovery_codes` |
| Sesión | Acceso autenticado guardado en una cookie; en la base se guarda el hash del id | `session` · `identity_sessions` |
| Token CSRF | Valor de doble envío (cookie + header) que protege los pedidos que modifican estado | `csrfToken` |
| Intento | Registro de un intento de acceso, para el límite de intentos | `identity_auth_attempts` |
| Dirección | Dirección de entrega guardada en la cuenta | `address` · `customers_addresses` |
| Favorito | Producto guardado por el cliente en su cuenta | `favorite` · `customers_favorites` |
| Baja de la cuenta | El cliente pide borrar su cuenta: se anonimiza el perfil y se borran las credenciales | `deleteAccount` |

## Otros

| Término | Definición | Identificador |
| --- | --- | --- |
| Terapia | Servicio que se consulta y coordina por WhatsApp; sin reserva online | `therapy` · `therapies_therapies` |
| Modalidad | Cómo se da la terapia: presencial o a distancia (`A VALIDAR`) | `modality`: `in_person`, `remote` |
| Precio de referencia | Precio orientativo de una terapia; no se cobra online | `referencePriceCents` |
| Imagen | Archivo subido al almacenamiento, con sus versiones redimensionadas | `mediaAsset` · `media_assets` |
| Configuración | Valores editables desde el panel, guardados como clave y valor | `setting` · `settings_settings` |
| Configuración pública | Subconjunto de solo lectura que consume la tienda | `publicSettings` |
| Auditoría | Registro de quién cambió qué en productos, configuración, terapias, admins y reembolsos | `auditEvent` · `audit_events` |
| Actor | Quién hizo algo: admin, cliente o sistema | `actorType`: `admin`, `customer`, `system` |
| Datos del comercio | Razón social, CUIT, dirección y contacto que exige la normativa | setting `store.legal` |
| Centavos | Unidad de todos los montos (bigint) | sufijo `_cents` / `Cents` |
