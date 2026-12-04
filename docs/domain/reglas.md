# Reglas del dominio

Cada regla tiene un id estable para citarla desde los tests (`it('R-STOCK-04: …')`) y desde el código. Un id **nunca se reutiliza**: si una regla se elimina, se marca como derogada.

**Cómo se garantiza** usa estas etiquetas, de la más fuerte a la más débil:

- **Restricción:** la base la rechaza (`CHECK`, `UNIQUE`, FK, `NOT NULL`, índice único parcial).
- **Transacción:** se hace dentro de una transacción con un `UPDATE` condicional o junto con otra escritura.
- **Servidor:** validación en la API (zod de `libs/contracts` o lógica del módulo).
- **Test:** hay un test que la nombra. Toda regla lleva al menos uno.

Las fuentes son la sección 5 del contexto v2 y las decisiones D5 a D24 del prompt 01.

## Stock (`R-STOCK`)

| Id | Regla | Cómo se garantiza |
| --- | --- | --- |
| R-STOCK-01 | La unidad de stock es la variante. Todo producto tiene al menos una variante, aunque sea la única. No se puede borrar ni desactivar la última variante activa (`PRODUCT_LAST_VARIANT`) | Servidor (alta del producto con su variante en la misma transacción) + Test |
| R-STOCK-02 | Cada variante tiene una sola fila en `inventory_stock`, creada en la misma transacción que la variante | Restricción (PK `variant_id`) + Transacción + Test |
| R-STOCK-03 | Nunca hay stock negativo ni reservas mayores al stock: `on_hand >= 0`, `reserved >= 0`, `reserved <= on_hand` | Restricción (`CHECK`) + Test |
| R-STOCK-04 | Disponible = `on_hand - reserved`. Es lo que ve el cliente ("Quedan N") y lo que se puede reservar | Restricción (vista `inventory_availability_v`) + Test |
| R-STOCK-05 | El admin fija `on_hand` de cualquier variante en cualquier momento, con bloqueo optimista: `UPDATE … WHERE version = :esperada`. Si cambió, responde 409 `STOCK_VERSION_CONFLICT` con el valor y la versión actuales. Nunca se pisa en silencio | Transacción (`UPDATE` condicional) + Test de concurrencia |
| R-STOCK-06 | El nuevo `on_hand` no puede quedar por debajo de `reserved`. Si pasa, falla con `STOCK_BELOW_RESERVED` e informa cuánto hay reservado | Transacción (`… AND :nuevo >= reserved`) + Restricción (`CHECK`) + Test |
| R-STOCK-07 | `version` sube con **todo** cambio de `on_hand` o de `reserved` (ediciones, reservas, conversiones y liberaciones) | Transacción (todo `UPDATE` hace `version = version + 1`) + Test |
| R-STOCK-08 | Cada cambio de `on_hand` escribe un movimiento en `inventory_movements` (antes, después, delta, motivo, actor, pedido si aplica, nota y fecha) **en la misma transacción** | Transacción + Restricción (`CHECK quantity_after = quantity_before + delta`) + Test que reconstruye `on_hand` sumando movimientos |
| R-STOCK-09 | Los motivos son `adjustment`, `sale`, `return`, `breakage` y `cancellation`. `sale` y `cancellation` llevan pedido; los demás, actor admin | Restricción (enum y `CHECK`) + Test |
| R-STOCK-10 | Al crear el pedido se reserva cada línea con `UPDATE … SET reserved = reserved + :q WHERE on_hand - reserved >= :q`. Si una línea no alcanza, falla todo con `STOCK_INSUFFICIENT` (detalle por variante: pedido y disponible), **antes** de ir a Mercado Pago | Transacción + Test de concurrencia (20 reservas de 1 sobre stock 5: 5 salen bien y 15 fallan) |
| R-STOCK-11 | La reserva dura lo que dice el setting `inventory.reservation_minutes` (30). Su `expires_at` es el del pedido | Servidor + Test |
| R-STOCK-12 | Como mucho hay una reserva `active` por pedido y variante | Restricción (índice único parcial) + Test |
| R-STOCK-13 | Al aprobarse el pago, la reserva se **convierte**: baja `on_hand` y `reserved`, se registra un movimiento `sale` y la reserva pasa a `converted`. Pasa una sola vez por reserva | Transacción (`UPDATE … WHERE status = 'active'`) + Test (un único movimiento `sale` ante webhooks duplicados) |
| R-STOCK-14 | Si el pedido se cancela estando pendiente, la reserva se **libera**: baja solo `reserved` y pasa a `released`. No es un movimiento, porque no cambia lo físico | Transacción + Test |
| R-STOCK-15 | Una reserva `active` con `expires_at` pasado sigue siendo válida hasta que el barrido la libera. Si el pago se aprueba antes del barrido, se convierte normalmente | Transacción + Test |
| R-STOCK-16 | Si se cancela un pedido pagado, el stock vuelve: sube `on_hand` con un movimiento `cancellation`, en la misma transacción que el cambio de estado | Transacción + Test |
| R-STOCK-17 | Las devoluciones posteriores a la entrega no pasan por la máquina de estados: son un ajuste del admin con motivo `return` | Servidor + Test |
| R-STOCK-18 | El umbral de "poco stock" se lee del setting `inventory.low_stock_threshold`; nunca está fijo en el código | Servidor + Test |

## Pedidos (`R-ORDER`)

| Id | Regla | Cómo se garantiza |
| --- | --- | --- |
| R-ORDER-01 | El estado del pedido y el estado del pago son dos dimensiones separadas, cada una con su máquina | Restricción (columnas y enums distintos) + Servidor (`libs/contracts`) |
| R-ORDER-02 | Solo se permiten las transiciones de [maquina-de-estados.md](maquina-de-estados.md). Cualquier otra responde `ORDER_INVALID_TRANSITION` | Servidor (`canTransition` de `libs/contracts`) + Transacción (`UPDATE … WHERE status = :desde`) + Test de la matriz completa |
| R-ORDER-03 | `shipped` solo aplica a `local_delivery` y `national_shipping`; `ready_for_pickup`, solo a `pickup` | Servidor + Restricción (`CHECK` sobre `shipping_method_kind`) + Test |
| R-ORDER-04 | Solo un cliente con el email verificado puede crear un pedido (`EMAIL_NOT_VERIFIED`) | Servidor + Test |
| R-ORDER-05 | Los montos los calcula siempre el servidor, incluido el envío. El cliente manda variantes, cantidades, método y dirección; nunca precios | Servidor (el esquema del body no tiene montos) + Test |
| R-ORDER-06 | `total_cents = subtotal_cents + shipping_cents`, y cada línea cumple `line_total_cents = unit_price_cents * quantity` | Restricción (`CHECK`) + Test |
| R-ORDER-07 | El pedido guarda una copia de los datos del cliente (nombre, email y teléfono), de la dirección y, por línea, del nombre del producto, la etiqueta de la variante, el SKU y el precio unitario. Cambios posteriores en el catálogo o en la cuenta no lo afectan | Restricción (columnas `NOT NULL`) + Test |
| R-ORDER-08 | Crear un pedido exige un header `Idempotency-Key` (`IDEMPOTENCY_KEY_MISSING`). Se guarda con el cliente, el hash del cuerpo y la respuesta por 24 h. Misma clave y mismo cuerpo: la misma respuesta. Misma clave y otro cuerpo: 422 `IDEMPOTENCY_KEY_REUSED`. Misma clave mientras la primera se procesa: 409 `IDEMPOTENCY_REQUEST_IN_PROGRESS` | Restricción (PK `customer_id, key`) + Transacción + Test |
| R-ORDER-09 | El carrito no puede estar vacío (`CART_EMPTY`) y solo admite productos y variantes activos (`PRODUCT_NOT_AVAILABLE`, `VARIANT_NOT_AVAILABLE`) | Servidor + Test |
| R-ORDER-10 | El pedido nace `pending_payment` con `expires_at = now() + inventory.reservation_minutes`, sus reservas activas y su pago `pending` | Transacción + Test |
| R-ORDER-11 | `code` es `EM-` + 6 caracteres Crockford base32, único. `tracking_token` son 128 bits aleatorios en base64url, único. Ninguno es el id ni es secuencial | Restricción (`UNIQUE` y `CHECK` de formato) + Servidor (reintento ante colisión) + Test |
| R-ORDER-12 | El seguimiento público (`tracking/:token`) devuelve solo el estado, el historial público y el número de seguimiento: **sin datos personales**, y con límite de intentos | Servidor + Test |
| R-ORDER-13 | Un pedido `pending_payment` vencido lo cancela el barrido con motivo `expired`, o `payment_rejected` si el último pago fue rechazado, **después** de conciliar con Mercado Pago | Servidor (barrido) + Test |
| R-ORDER-14 | Un pago rechazado no cancela el pedido: el cliente puede reintentar dentro de la misma preferencia hasta que venza | Servidor + Test |
| R-ORDER-15 | El cliente puede abandonar su pedido pendiente (`abandoned`): antes se concilia con Mercado Pago, y la reserva se libera en el momento | Servidor + Transacción + Test |
| R-ORDER-16 | El admin puede cancelar un pedido `paid`, `preparing` o `ready_for_pickup` (motivo `admin`, con nota obligatoria). El stock vuelve (R-STOCK-16) y el pago queda `approved`: el panel lo muestra como **reembolso pendiente** hasta que se registre el reembolso | Transacción + Test |
| R-ORDER-17 | **Pago tardío** sobre un pedido cancelado por `expired`, `payment_rejected` o `abandoned`: se intenta reservar de nuevo. Si hay stock, el pedido pasa a `paid` (transición de excepción, solo el sistema). Si no, queda `cancelled` con motivo `late_payment_no_stock` y el pago `approved` (reembolso pendiente) | Transacción + Test |
| R-ORDER-18 | `delivered` es terminal. `cancelled` es terminal salvo por R-ORDER-17 | Servidor + Test de la matriz |
| R-ORDER-19 | Cada cambio de estado (y de motivo de cancelación) se registra en `orders_status_history` con actor y fecha, en la misma transacción | Transacción + Test |
| R-ORDER-20 | `cancel_reason` tiene valor si y solo si el estado es `cancelled` | Restricción (`CHECK`) + Test |
| R-ORDER-21 | El número de seguimiento es obligatorio al pasar a `shipped` con `national_shipping` (`TRACKING_NUMBER_REQUIRED`) y opcional con `local_delivery` | Servidor + Restricción (`CHECK`) + Test |
| R-ORDER-22 | Reintentar el pago solo es posible con el pedido `pending_payment` y sin vencer (`ORDER_NOT_PAYABLE`) | Servidor + Test |

## Pagos (`R-PAY`)

| Id | Regla | Cómo se garantiza |
| --- | --- | --- |
| R-PAY-01 | Se cobra con Mercado Pago Checkout Pro detrás de `PaymentGateway`. Solo medios al instante: se excluyen `ticket` y `atm` (a verificar en el 07) | Servidor + Test con el falso de Mercado Pago |
| R-PAY-02 | La preferencia vence en `orders_orders.expires_at` y su `external_reference` es el id del pedido | Servidor + Test |
| R-PAY-03 | Hay un pago por pedido. Los reintentos dentro de la misma preferencia actualizan ese pago | Restricción (`UNIQUE order_id`) + Test |
| R-PAY-04 | `pending` es el estado inicial: la preferencia existe pero todavía no hay ningún pago en Mercado Pago | Servidor + Test |
| R-PAY-05 | El webhook se verifica con la firma `x-signature` (HMAC-SHA256, formato a verificar en el 07). Firma inválida: 401 `WEBHOOK_SIGNATURE_INVALID`, sin ningún efecto | Servidor + Test |
| R-PAY-06 | **Nunca se le cree al cuerpo del webhook:** siempre se consulta el pago por id en Mercado Pago y se usa esa respuesta | Servidor + Test (un webhook con cuerpo `approved` falso no aprueba nada) |
| R-PAY-07 | Los eventos se deduplican en `payments_webhook_events`; un evento repetido no tiene efecto | Restricción (`UNIQUE provider, event_key`) + Test |
| R-PAY-08 | El mapeo de estados de Mercado Pago a los nuestros está en [maquina-de-estados.md](maquina-de-estados.md) y es **a verificar en el 07** | Servidor + Test |
| R-PAY-09 | Si el monto pagado no es igual al total del pedido o la moneda no es `ARS`, el pago queda `in_dispute`, el pedido no se aprueba y se registra una alerta | Servidor + Test |
| R-PAY-10 | Aprobar es idempotente: el mismo pago aprobado dos veces deja un solo movimiento `sale` por línea y un solo email | Transacción + Test |
| R-PAY-11 | El barrido de vencimientos corre cada minuto con `pg_try_advisory_lock`, y concilia con Mercado Pago (buscando por `external_reference`) antes de cancelar | Servidor + Test |
| R-PAY-12 | Los webhooks cuyo procesamiento falló se reintentan cada 10 minutos, con otro advisory lock | Servidor + Test |
| R-PAY-13 | El reembolso es manual: el admin devuelve la plata desde Mercado Pago y lo registra en el panel con nota, actor y referencia opcional. Solo se puede con el pedido `cancelled` y el pago `approved` (`REFUND_NOT_PENDING`). El pago pasa a `refunded`. No se llama a Mercado Pago | Servidor + Transacción + Auditoría + Test |
| R-PAY-14 | Un pago `in_dispute` genera una alerta en el inicio del panel; el estado del pedido no cambia solo | Servidor + Test |
| R-PAY-15 | Al pasar el pedido a `paid` se envía una sola vez el email "recibimos tu pago" con el código y el link de seguimiento | Servidor + Test con Mailpit |

## Envíos (`R-SHIP`)

| Id | Regla | Cómo se garantiza |
| --- | --- | --- |
| R-SHIP-01 | Los métodos son retiro en el local (`pickup`), envío local (`local_delivery`) y correo a todo el país (`national_shipping`) | Restricción (enum) |
| R-SHIP-02 | El costo lo calcula el servidor antes de pagar, con `shipping_rates` (método por zona; en la Fase 1, la zona es la provincia). El retiro cuesta 0 | Servidor + Test |
| R-SHIP-03 | Si el método no tiene tarifas cargadas, responde `SHIPPING_NOT_CONFIGURED`; si no hay tarifa para la provincia, `SHIPPING_ZONE_NOT_COVERED`; si el método está inactivo, `SHIPPING_METHOD_UNAVAILABLE` | Servidor + Test |
| R-SHIP-04 | Un producto "solo retiro" no se puede enviar. El carrito lo avisa y el servidor lo valida (`PICKUP_ONLY_PRODUCT`, con los productos afectados) | Servidor + Test |
| R-SHIP-05 | El pedido guarda una copia del método y del costo de envío | Restricción (`NOT NULL`) + Test |
| R-SHIP-06 | Los métodos y las tarifas se editan desde Configuración y quedan en la auditoría. Los valores son `A VALIDAR` y bloquean la salida a producción | Servidor + Auditoría |

## Catálogo (`R-CAT`)

| Id | Regla | Cómo se garantiza |
| --- | --- | --- |
| R-CAT-01 | El producto declara sus ejes de atributo (`attribute_axes`). Las claves de los atributos de cada variante son exactamente esos ejes (`VARIANT_ATTRIBUTES_MISMATCH`) | Servidor + Restricción (`CHECK jsonb_typeof`) + Test |
| R-CAT-02 | La combinación de atributos es única por producto (`VARIANT_ATTRIBUTES_DUPLICATE`) | Restricción (`UNIQUE product_id, attributes`) + Test |
| R-CAT-03 | El precio y el SKU son de la variante. El SKU es único (`SKU_TAKEN`) | Restricción (`UNIQUE`) + Test |
| R-CAT-04 | El slug del producto es único (`SLUG_TAKEN`) | Restricción (`UNIQUE`) + Test |
| R-CAT-05 | Un producto tiene una categoría y cero o más intenciones | Restricción (FK `NOT NULL` + tabla puente) |
| R-CAT-06 | Los productos con `featured_rank` no nulo son destacados, ordenados por ese valor. El primero es el spotlight. El valor es único | Restricción (índice único parcial) + Test |
| R-CAT-07 | Los productos o variantes inactivos no se ven en la tienda ni se pueden comprar | Servidor + Test |
| R-CAT-08 | La búsqueda usa el full-text search de Postgres en `spanish` con `unaccent` (encuentra "lavanda" escribiendo "lavánda") | Restricción (columna generada + GIN) + Test |
| R-CAT-09 | Los filtros del catálogo y del buscador del panel viven en la URL, con los mismos nombres que la query de la API | Servidor (serializadores de `libs/contracts`) + Test de ida y vuelta |
| R-CAT-10 | Las advertencias de seguridad y el modo de uso son campos propios del producto | Restricción (columnas) |

## Cuentas y acceso (`R-AUTH`, `R-CUST`)

| Id | Regla | Cómo se garantiza |
| --- | --- | --- |
| R-AUTH-01 | La contraseña del cliente tiene al menos 8 caracteres y se guarda con argon2id | Servidor + Test |
| R-AUTH-02 | Los códigos de un solo uso tienen 6 dígitos, vencen a los 15 minutos, admiten 5 intentos y se guardan con hash. Pedir uno nuevo invalida el anterior | Restricción (índice único parcial, `CHECK attempts`) + Servidor + Test |
| R-AUTH-03 | La sesión del cliente dura 30 días deslizantes | Servidor + Test |
| R-AUTH-04 | El admin entra con un código por email más TOTP obligatorio. Tiene 10 códigos de recuperación de un solo uso. Un comando de CLI `admin:reset-totp` resetea el TOTP | Servidor + Test |
| R-AUTH-05 | La sesión del admin dura 12 horas, absolutas | Servidor + Test |
| R-AUTH-06 | La sesión viaja en una cookie `HttpOnly`, `Secure` y `SameSite=Lax`. Todo pedido que modifica estado exige el token CSRF de doble envío (`CSRF_INVALID`), salvo el webhook de Mercado Pago | Servidor + Test |
| R-AUTH-07 | En la base se guarda el hash del id de sesión, nunca el id | Restricción (columna `token_hash`) + Test |
| R-AUTH-08 | Los intentos fallidos se cuentan en Postgres por email y por IP. Pasado el límite, `RATE_LIMITED` | Servidor + Test |
| R-AUTH-09 | El email es único por tipo de cuenta, sin distinguir mayúsculas | Restricción (índice único sobre `kind, lower(email)`) + Test |
| R-AUTH-10 | "Olvidé mi contraseña" responde siempre igual, exista o no la cuenta. Restablecer la contraseña cierra todas las sesiones del cliente | Servidor + Test |
| R-AUTH-11 | El secreto TOTP se guarda cifrado | Servidor + Test |
| R-CUST-01 | Para comprar hace falta una cuenta con el email verificado (ver R-ORDER-04). El registro y la verificación ocurren dentro del checkout | Servidor + Test |
| R-CUST-02 | La cuenta tiene nombre, email, teléfono y dirección. La dirección se puede cambiar en el checkout, y el pedido guarda una copia | Servidor + Test |
| R-CUST-03 | Los favoritos se guardan en la cuenta. Sin sesión, el corazón pide ingresar | Servidor + Restricción (PK `customer_id, product_id`) |
| R-CUST-04 | El cliente puede pedir la baja de su cuenta: se anonimiza el perfil, se borran las credenciales, las direcciones y los favoritos, y se cierran las sesiones. Los pedidos conservan su copia. Si tiene pedidos en curso, responde `ACCOUNT_DELETION_BLOCKED`. El plazo de retención es `A VALIDAR` | Transacción + Test |

## Terapias, configuración, auditoría y legales

| Id | Regla | Cómo se garantiza |
| --- | --- | --- |
| R-THER-01 | Las terapias solo se consultan por WhatsApp en la Fase 1: un botón abre un mensaje armado con la terapia y la modalidad. No hay reserva online | Servidor (no hay endpoint de reserva) |
| R-THER-02 | Si la descripción de una terapia contiene "cura", "sana", "trata" o "tratamiento", la respuesta trae la advertencia `THERAPY_HEALTH_CLAIM_WARNING`. No bloquea | Servidor + Test |
| R-THER-03 | La ficha de cada terapia muestra el aviso "No reemplaza el tratamiento médico ni psicológico" | Test e2e del front |
| R-SET-01 | Los valores configurables (WhatsApp, datos del comercio, umbral de poco stock y duración de la reserva) viven en `settings_settings`, nunca en el código. Los envíos viven en `shipping_*` | Servidor + Test |
| R-SET-02 | Cada clave tiene su esquema en `libs/contracts`; una clave desconocida responde `SETTING_KEY_UNKNOWN` y un valor inválido, `VALIDATION_FAILED` | Servidor + Test |
| R-SET-03 | Hay un subconjunto público de solo lectura (`settings/public`). Los valores `A VALIDAR` son `null`, y lo que bloquea un flujo responde un `code` claro | Servidor + Test |
| R-AUDIT-01 | Los cambios en productos, variantes (salvo stock), categorías, configuración, envíos, terapias, admins y reembolsos se registran en `audit_events` (actor, entidad, acción y cambios), en la misma transacción | Transacción + Test |
| R-AUDIT-02 | Los cambios de stock y de estado tienen su propia historia (`inventory_movements` y `orders_status_history`) y no se duplican en `audit_events` | Servidor |
| R-LEGAL-01 | Los precios que se muestran son finales, con impuestos | Servidor (un solo `price_cents`) |
| R-LEGAL-02 | El botón de arrepentimiento registra una solicitud (`orders_withdrawal_requests`) y la muestra en el panel. Lo que exige la normativa es `A VALIDAR` | Servidor + Test |
