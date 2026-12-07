# Catálogo de errores

Formato RFC 9457 (`application/problem+json`) con un `code` estable en `SCREAMING_SNAKE_CASE` (ADR 0008). Este catálogo se **documenta** acá y se **implementa** como enum cerrado en `libs/contracts` (`errorCatalog`, con su estado HTTP, y `problemSchemas`, con los campos extra de cada `code`).

```json
{
  "type": "about:blank",
  "title": "El stock cambió",
  "status": 409,
  "code": "STOCK_VERSION_CONFLICT",
  "detail": "La variante cambió desde que abriste la pantalla.",
  "currentOnHand": 7,
  "currentReserved": 2,
  "currentVersion": 15
}
```

`type` es siempre `about:blank`: el que discrimina es `code` (decisión del 03A; así no hace falta un dominio, que sigue `A VALIDAR`).

**Reglas del catálogo:**

- Un `code` nunca se renombra ni se reutiliza con otro significado. Agregar uno es un cambio de contrato.
- Los **mensajes son sugerencias** es-AR para el front, con el tono de la marca: qué pasó y qué hacer, tratando de vos. Los textos finales son `A VALIDAR`. El `detail` del servidor no se muestra tal cual.
- Los campos extra se tipan por `code` en `libs/contracts`.

## Comunes

| `code` | HTTP | Cuándo ocurre | Mensaje sugerido |
| --- | --- | --- | --- |
| `VALIDATION_FAILED` | 400 | El cuerpo, la query o los parámetros no cumplen el esquema. Trae `errors` por campo | "Revisá los datos marcados y probá de nuevo." |
| `UNAUTHENTICATED` | 401 | Falta la sesión o no es válida | "Ingresá a tu cuenta para seguir." |
| `SESSION_EXPIRED` | 401 | La sesión venció o se cerró | "Tu sesión venció. Ingresá de nuevo y seguís donde estabas." |
| `FORBIDDEN` | 403 | La sesión no tiene permiso para el recurso | "No tenés permiso para hacer esto." |
| `CSRF_INVALID` | 403 | Falta el token CSRF o no coincide (R-AUTH-06) | "Por seguridad, recargá la página y probá de nuevo." |
| `NOT_FOUND` | 404 | El recurso no existe o no es visible (incluye productos inactivos y tokens de seguimiento inválidos) | "No encontramos lo que buscabas." |
| `RATE_LIMITED` | 429 | Se superó el límite de intentos (R-AUTH-08). Trae `retryAfterSeconds` | "Hiciste muchos intentos seguidos. Esperá unos minutos y probá de nuevo." |
| `INTERNAL_ERROR` | 500 | Error no previsto. Sin stack ni detalles | "Algo salió mal de nuestro lado. Probá de nuevo en un rato." |
| `IDEMPOTENCY_KEY_MISSING` | 400 | Falta el header `Idempotency-Key` donde es obligatorio (R-ORDER-08) | Error de integración; no lo ve el cliente. Fallback: "No pudimos procesar tu pedido. Probá de nuevo." |
| `IDEMPOTENCY_KEY_REUSED` | 422 | Misma clave con otro cuerpo (R-ORDER-08) | Error de integración. Fallback: "Tu carrito cambió. Revisalo y confirmá de nuevo." |
| `IDEMPOTENCY_REQUEST_IN_PROGRESS` | 409 | Misma clave mientras la primera todavía se procesa | "Estamos procesando tu pedido. Esperá unos segundos." |

## identity

| `code` | HTTP | Cuándo ocurre | Mensaje sugerido |
| --- | --- | --- | --- |
| `INVALID_CREDENTIALS` | 401 | Email o contraseña incorrectos (no dice cuál) | "El email o la contraseña no coinciden." |
| `EMAIL_ALREADY_REGISTERED` | 409 | Registro con un email que ya tiene cuenta de cliente | "Ya hay una cuenta con ese email. Ingresá o recuperá tu contraseña." |
| `EMAIL_NOT_VERIFIED` | 403 | El cliente intenta comprar sin verificar el email (R-ORDER-04) | "Confirmá tu email con el código que te mandamos para poder comprar." |
| `CODE_INVALID` | 422 | Código de un solo uso incorrecto. Trae `attemptsLeft` | "El código no es correcto. Te quedan N intentos." |
| `CODE_EXPIRED` | 422 | El código venció (15 minutos) o fue reemplazado | "El código venció. Pedí uno nuevo." |
| `CODE_ATTEMPTS_EXCEEDED` | 422 | Se agotaron los 5 intentos del código | "Hiciste muchos intentos con este código. Pedí uno nuevo." |
| `TOTP_SETUP_REQUIRED` | 403 | El admin no configuró el TOTP todavía | "Configurá tu app autenticadora para terminar de ingresar." |
| `TOTP_ALREADY_ENABLED` | 409 | El admin pide configurar el TOTP cuando ya lo tiene (agregado en el 03A: evita pisar el segundo factor) | Error de integración. Fallback: "Tu app autenticadora ya está configurada." |
| `TOTP_INVALID` | 422 | Código TOTP incorrecto | "El código de la app no es correcto. Fijate que la hora del celular esté bien." |
| `RECOVERY_CODE_INVALID` | 422 | Código de recuperación incorrecto o ya usado | "Ese código de recuperación no es válido o ya se usó." |

## customers

| `code` | HTTP | Cuándo ocurre | Mensaje sugerido |
| --- | --- | --- | --- |
| `ACCOUNT_DELETION_BLOCKED` | 409 | Baja de la cuenta con pedidos en curso (R-CUST-04) | "Tenés pedidos en curso. Cuando terminen, vas a poder dar de baja tu cuenta." |

## catalog

| `code` | HTTP | Cuándo ocurre | Mensaje sugerido |
| --- | --- | --- | --- |
| `PRODUCT_NOT_AVAILABLE` | 422 | El carrito o el pedido incluye un producto inactivo. Trae los productos | "Un producto de tu carrito ya no está disponible. Lo sacamos para que puedas seguir." |
| `VARIANT_NOT_AVAILABLE` | 422 | El carrito o el pedido incluye una variante inactiva | "Una de las opciones que elegiste ya no está disponible." |
| `SLUG_TAKEN` | 409 | Panel: el slug ya existe (R-CAT-04) | "Ya hay un producto con esa dirección web. Cambiala." |
| `SKU_TAKEN` | 409 | Panel: el SKU ya existe (R-CAT-03) | "Ese SKU ya está en uso." |
| `VARIANT_ATTRIBUTES_DUPLICATE` | 409 | Panel: dos variantes con la misma combinación (R-CAT-02) | "Ya hay una variante con esa combinación." |
| `VARIANT_ATTRIBUTES_MISMATCH` | 422 | Panel: los atributos no coinciden con los ejes del producto (R-CAT-01) | "Completá un valor para cada atributo del producto." |
| `PRODUCT_LAST_VARIANT` | 409 | Panel: borrar o desactivar la última variante activa (R-STOCK-01) | "Un producto necesita al menos una variante activa." |

## inventory

| `code` | HTTP | Cuándo ocurre | Mensaje sugerido |
| --- | --- | --- | --- |
| `STOCK_VERSION_CONFLICT` | 409 | Panel: el stock cambió desde que se abrió la pantalla (R-STOCK-05). Trae `currentOnHand`, `currentReserved` y `currentVersion` | "El stock cambió mientras editabas: ahora hay N. Revisalo y guardá de nuevo." |
| `STOCK_BELOW_RESERVED` | 409 | Panel: el nuevo stock queda por debajo de lo reservado (R-STOCK-06). Trae `reserved` | "Hay R unidades reservadas en pagos en curso: el mínimo es R." |
| `STOCK_INSUFFICIENT` | 409 | Al crear el pedido, alguna línea no alcanza (R-STOCK-10). Trae por variante lo pedido y lo disponible | "No alcanza el stock de algunos productos. Ajustamos las cantidades para que puedas seguir." |

## orders

| `code` | HTTP | Cuándo ocurre | Mensaje sugerido |
| --- | --- | --- | --- |
| `CART_EMPTY` | 422 | Crear un pedido sin líneas (R-ORDER-09) | "Tu carrito está vacío." |
| `ORDER_INVALID_TRANSITION` | 409 | Cambio de estado no permitido o el pedido ya cambió (R-ORDER-02). Trae el estado actual | "El pedido ya cambió de estado. Recargá para ver cómo quedó." |
| `ORDER_NOT_PAYABLE` | 409 | Reintentar el pago de un pedido que no está pendiente o ya venció (R-ORDER-22) | "Este pedido ya no se puede pagar. Armá el carrito de nuevo." |
| `TRACKING_NUMBER_REQUIRED` | 422 | Panel: pasar a enviado por correo sin número de seguimiento (R-ORDER-21) | "Cargá el número de seguimiento del correo." |
| `REFUND_NOT_PENDING` | 409 | Panel: registrar un reembolso sin pedido cancelado con pago aprobado (R-PAY-13) | "Este pedido no tiene un reembolso pendiente." |

## payments

| `code` | HTTP | Cuándo ocurre | Mensaje sugerido |
| --- | --- | --- | --- |
| `WEBHOOK_SIGNATURE_INVALID` | 401 | Webhook con firma inválida (R-PAY-05). Solo lo ve Mercado Pago | Sin mensaje: no llega a ninguna persona |
| `PAYMENT_PROVIDER_UNAVAILABLE` | 503 | Mercado Pago no respondió al crear la preferencia | "Mercado Pago no responde en este momento. Tu pedido quedó guardado: probá pagar de nuevo en unos minutos." |

## shipping

| `code` | HTTP | Cuándo ocurre | Mensaje sugerido |
| --- | --- | --- | --- |
| `SHIPPING_NOT_CONFIGURED` | 422 | El método no tiene tarifas cargadas (R-SHIP-03) | "Por ahora solo retiro en el local." |
| `SHIPPING_ZONE_NOT_COVERED` | 422 | No hay tarifa para la provincia | "Todavía no hacemos envíos a tu provincia. Podés retirar en el local." |
| `SHIPPING_METHOD_UNAVAILABLE` | 422 | El método está inactivo | "Ese método de entrega no está disponible. Elegí otro." |
| `PICKUP_ONLY_PRODUCT` | 422 | Envío con productos "solo retiro" (R-SHIP-04). Trae los productos | "Algunos productos son solo para retirar en el local. Pasá a retiro o sacalos del carrito." |

## media

| `code` | HTTP | Cuándo ocurre | Mensaje sugerido |
| --- | --- | --- | --- |
| `MEDIA_TYPE_NOT_ALLOWED` | 415 | Panel: el archivo no es JPEG, PNG ni WebP | "Subí una imagen JPG, PNG o WebP." |
| `MEDIA_TOO_LARGE` | 413 | Panel: el archivo supera el tope (A COMPLETAR EN EL 05) | "La imagen es muy pesada. Probá con una de menos de N MB." |

## settings

| `code` | HTTP | Cuándo ocurre | Mensaje sugerido |
| --- | --- | --- | --- |
| `SETTING_KEY_UNKNOWN` | 404 | Panel: clave de configuración inexistente (R-SET-02) | Error de integración. Fallback: "No encontramos esa configuración." |

## Advertencias (no son errores)

Viajan en un campo `warnings` de una respuesta exitosa. No son `problem+json`.

| `code` | Cuándo ocurre | Mensaje sugerido |
| --- | --- | --- |
| `THERAPY_HEALTH_CLAIM_WARNING` | Panel: la descripción de una terapia contiene "cura", "sana", "trata" o "tratamiento" (R-THER-02). Trae las palabras | "Ojo: la descripción usa palabras como «cura» o «sana». Evitá prometer resultados de salud." |
