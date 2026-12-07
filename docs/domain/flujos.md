# Flujos

Diagramas de secuencia de los flujos críticos. Las rutas son orientativas: el registro de endpoints definitivo vive en `libs/contracts` y se lista en [`docs/contracts/v1.md`](../contracts/v1.md), siempre bajo `/api/v1`. Los ids de reglas (`R-…`) y de transiciones (`O…`, `P…`) remiten a [reglas.md](reglas.md) y [maquina-de-estados.md](maquina-de-estados.md).

**Participantes:**

- **Cliente:** la persona en el navegador.
- **Tienda:** `apps/tienda`. **Panel:** `apps/panel`.
- **API:** `apps/api`, con sus módulos.
- **DB:** Postgres.
- **MP:** Mercado Pago (en desarrollo, el falso de Mercado Pago).
- **Email:** `EmailSender` (en desarrollo, Mailpit).

## 1. Registro y verificación del email dentro del checkout

El visitante arma el carrito sin cuenta. Al tocar "Continuar", el checkout le pide registrarse o ingresar **sin salir del flujo** (R-CUST-01). El carrito sigue en el navegador.

```mermaid
sequenceDiagram
    autonumber
    actor C as Cliente
    participant T as Tienda
    participant A as API
    participant DB as DB
    participant E as Email

    C->>T: Continuar con el carrito
    T->>A: GET me
    A-->>T: 401 UNAUTHENTICATED
    T-->>C: Paso "Tu cuenta" (registro o ingreso, en la misma pantalla)
    C->>T: Nombre, email, teléfono, dirección y contraseña
    T->>A: POST auth/customer/register (con CSRF)
    A->>DB: Intentos por email e IP (R-AUTH-08)
    alt Email ya registrado
        A-->>T: 409 EMAIL_ALREADY_REGISTERED
        T-->>C: Ofrece ingresar con ese email
    else Nuevo
        A->>DB: BEGIN. Cuenta (argon2id), perfil, dirección principal, código de 6 dígitos (hash, 15 min). COMMIT
        A->>E: Código de verificación
        A-->>T: 201 con sesión (cookie HttpOnly) y email sin verificar
        E-->>C: Email con el código
        C->>T: Ingresa el código
        T->>A: POST auth/customer/verify-email
        alt Código correcto y vigente
            A->>DB: email_verified_at = now(), código consumido
            A-->>T: 200
            T-->>C: Sigue al paso "Entrega" con los datos precargados
        else Incorrecto, vencido o agotado
            A->>DB: attempts + 1
            A-->>T: 422 CODE_INVALID / CODE_EXPIRED / CODE_ATTEMPTS_EXCEEDED
            T-->>C: Mensaje y "Reenviar código"
        end
    end
```

- Si el cliente ya tiene cuenta, el mismo paso ofrece ingresar (`auth/customer/login`) y, si el email no está verificado, manda un código nuevo.
- Si el cliente intenta crear el pedido con el email sin verificar, la API responde `EMAIL_NOT_VERIFIED` y la tienda vuelve al paso del código.

## 2. Checkout: carrito → pedido con reserva → preferencia → redirección → vuelta

```mermaid
sequenceDiagram
    autonumber
    actor C as Cliente
    participant T as Tienda
    participant A as API
    participant DB as DB
    participant MP as Mercado Pago

    C->>T: Elige entrega y dirección
    T->>A: POST shipping/quote (líneas, método, provincia)
    A->>DB: Tarifa de shipping_rates y productos solo retiro
    A-->>T: Costo de envío o SHIPPING_NOT_CONFIGURED / SHIPPING_ZONE_NOT_COVERED / PICKUP_ONLY_PRODUCT
    C->>T: Pagar
    T->>A: POST orders (Idempotency-Key, variantes, cantidades, método, dirección)
    A->>DB: Busca orders_idempotency_keys (customer_id, key)
    alt Clave conocida con el mismo cuerpo
        A-->>T: La misma respuesta guardada
    else Clave conocida con otro cuerpo
        A-->>T: 422 IDEMPOTENCY_KEY_REUSED
    else Clave nueva
        A->>DB: BEGIN
        A->>DB: Inserta la clave (response_status null)
        A->>DB: Precios actuales, montos y envío calculados por el servidor (R-ORDER-05)
        A->>DB: UPDATE inventory_stock SET reserved = reserved + q WHERE on_hand - reserved >= q (por línea)
        alt Alguna línea no alcanza
            A->>DB: ROLLBACK
            A-->>T: 409 STOCK_INSUFFICIENT (pedido y disponible por variante)
        else Alcanza
            A->>DB: Pedido pending_payment, líneas con copia, reservas active, pago pending, historial (O1, P1)
            A->>DB: COMMIT
            A->>MP: Crear preferencia (external_reference = id, vence en expires_at, sin ticket ni atm)
            alt Mercado Pago responde
                A->>DB: Guarda preference_id y la respuesta en la clave de idempotencia
                A-->>T: 201 con code y URL de pago
                T->>MP: Redirección a Checkout Pro
                C->>MP: Paga
                MP-->>T: Vuelve a /pago/resultado?pedido=code
                T->>A: GET me/orders/code
                A-->>T: Estado del pedido y del pago
                T-->>C: Pantalla aprobado, pendiente o rechazado
            else Mercado Pago no responde
                A-->>T: 503 PAYMENT_PROVIDER_UNAVAILABLE
                Note over A,DB: El pedido queda pending_payment y el cliente puede reintentar el pago (R-ORDER-22). Si no, vence con el barrido
            end
        end
    end
```

- La pantalla de resultado **no confía en los parámetros de la vuelta**: consulta el estado a la API, que solo cambia por el webhook o el barrido. Si todavía está `pending`, la tienda vuelve a consultar cada pocos segundos durante un rato.
- El rechazo no cancela el pedido (R-ORDER-14): el cliente puede reintentar dentro de la misma preferencia hasta `expires_at`.

## 3. Webhook: firma, consulta, aprobación, conversión de la reserva y email

```mermaid
sequenceDiagram
    autonumber
    participant MP as Mercado Pago
    participant A as API
    participant DB as DB
    participant E as Email

    MP->>A: POST payments/mercadopago/webhook (x-signature, x-request-id)
    A->>A: Verifica la firma HMAC-SHA256 (formato a verificar en el 07)
    alt Firma inválida
        A-->>MP: 401 WEBHOOK_SIGNATURE_INVALID (sin efecto, sin guardar)
    else Firma válida
        A->>DB: INSERT payments_webhook_events ON CONFLICT DO NOTHING
        alt Evento repetido
            A-->>MP: 200 (sin efecto)
        else Evento nuevo
            A-->>MP: 200 rápido
            A->>MP: getPayment(id). Nunca se le cree al cuerpo
            MP-->>A: Estado, monto, moneda y external_reference
            A->>DB: BEGIN
            A->>DB: Pago y pedido (por external_reference) con lock
            alt approved con monto y moneda correctos y pedido pending_payment
                A->>DB: Reservas active a converted. on_hand - q, reserved - q, version + 1
                A->>DB: Movimiento sale por línea (R-STOCK-13)
                A->>DB: Pedido paid, pago approved, historial (O2, P3)
                A->>DB: COMMIT
                A->>E: "Recibimos tu pago" con código y link de seguimiento
            else approved sobre pedido cancelado por vencimiento
                Note over A,DB: Ver el flujo 5 (pago tardío)
            else approved con monto o moneda distintos
                A->>DB: Pago in_dispute y alerta (P5, R-PAY-09). COMMIT
            else pending, in_process o authorized
                A->>DB: Pago in_process (P2). COMMIT
            else rejected o cancelled
                A->>DB: Pago rejected (P4). El pedido sigue pendiente. COMMIT
            else charged_back o in_mediation
                A->>DB: Pago in_dispute y alerta (P6). COMMIT
            end
            A->>DB: Evento processed
        end
    end
    Note over A,DB: Si algo falla después del 200, el evento queda failed y lo reintenta el barrido de webhooks cada 10 minutos (R-PAY-12)
```

- La aprobación es idempotente (R-PAY-10): si el pago ya está `approved` y el pedido ya está `paid`, no se hace nada.
- Los nombres de los headers, el manifiesto de la firma y el mapeo de estados son **a verificar en el prompt de pagos** (07-BACK).

## 4. Barrido de vencimientos y conciliación

Corre cada minuto dentro de la API (R-PAY-11).

```mermaid
sequenceDiagram
    autonumber
    participant S as Barrido
    participant A as API
    participant DB as DB
    participant MP as Mercado Pago

    S->>DB: pg_try_advisory_lock(clave del barrido de vencimientos)
    alt Otra instancia tiene el lock
        DB-->>S: false
        Note over S: No hace nada hasta el próximo minuto
    else Lock tomado
        DB-->>S: true
        S->>DB: Pedidos pending_payment con expires_at < now() (en lotes)
        loop Por cada pedido vencido
            S->>MP: Buscar pagos por external_reference
            MP-->>S: Pagos del pedido
            alt Hay un pago approved
                S->>A: Aplicar como el flujo 3 (O2)
            else Sin pago approved
                S->>DB: BEGIN
                S->>DB: UPDATE orders_orders SET status = cancelled WHERE id = :id AND status = pending_payment
                S->>DB: cancel_reason expired, o payment_rejected si el último pago fue rejected (O3, O4)
                S->>DB: Reservas active a released. reserved - q, version + 1. Sin movimiento (R-STOCK-14)
                S->>DB: Historial con actor system
                S->>DB: COMMIT
            end
        end
        S->>DB: pg_advisory_unlock
    end
```

- Si Mercado Pago no responde, el pedido **no** se cancela en esa vuelta: se reintenta en la siguiente. Hay un tope (A COMPLETAR EN EL 07) después del cual se cancela igual y queda cubierto por el pago tardío.
- Un pago `in_process` al vencer no frena la cancelación: si después se aprueba, entra por el flujo 5.
- El reintento de webhooks fallidos (cada 10 minutos) es otro barrido con otra clave de lock y la misma lógica del flujo 3.

## 5. Pago aprobado tarde

Mercado Pago aprueba un pago cuando el pedido ya fue cancelado por `expired`, `payment_rejected` o `abandoned` (R-ORDER-17).

```mermaid
sequenceDiagram
    autonumber
    participant MP as Mercado Pago
    participant A as API
    participant DB as DB
    participant E as Email
    participant P as Panel

    MP->>A: Webhook (o lo encuentra el barrido)
    A->>MP: getPayment(id)
    MP-->>A: approved, monto y moneda correctos
    A->>DB: BEGIN. Pedido cancelled (expired, payment_rejected o abandoned) con lock
    A->>DB: Por línea, UPDATE inventory_stock SET on_hand = on_hand - q, version + 1 WHERE on_hand - reserved >= q
    alt Todas las líneas alcanzan
        A->>DB: Movimiento sale por línea con el pedido
        A->>DB: Pedido paid, cancel_reason null, pago approved, historial actor system (O12)
        A->>DB: COMMIT
        A->>E: "Recibimos tu pago"
    else Alguna línea no alcanza
        A->>DB: ROLLBACK de los descuentos
        A->>DB: BEGIN. Pago approved, cancel_reason late_payment_no_stock, historial (O13). COMMIT
        A->>P: Alerta "Reembolso pendiente" en el inicio del panel
        Note over P: El admin devuelve la plata desde Mercado Pago y lo registra (flujo 7, segunda parte)
    end
```

- Reservar y convertir en la misma transacción equivale a bajar `on_hand` con la condición de disponible: no hace falta crear una reserva intermedia.
- El email al cliente en el caso sin stock (avisarle que se le va a devolver la plata) es `A VALIDAR`: en la Fase 1 hay solo cuatro emails y este no está entre ellos.

## 6. Edición de stock con 409

```mermaid
sequenceDiagram
    autonumber
    actor Ad as Admin
    participant P as Panel
    participant A as API
    participant DB as DB

    P->>A: GET admin/inventory (con filtros de la URL)
    A-->>P: Variantes con on_hand, reserved, available y version
    Ad->>P: Cambia el stock de una variante a N y guarda
    P->>A: PATCH admin/inventory/variantId (onHand N, expectedVersion v, reason, note)
    A->>DB: BEGIN
    A->>DB: UPDATE inventory_stock SET on_hand = N, version + 1 WHERE variant_id AND version = v AND N >= reserved RETURNING
    alt Una fila
        A->>DB: Movimiento (antes, después, delta, motivo, actor admin) en la misma transacción
        A->>DB: COMMIT
        A-->>P: 200 con on_hand, reserved, available y la version nueva
        P-->>Ad: "Stock actualizado"
    else Ninguna fila
        A->>DB: SELECT on_hand, reserved, version
        A->>DB: ROLLBACK
        alt version distinta de v
            A-->>P: 409 STOCK_VERSION_CONFLICT (currentOnHand, currentReserved, currentVersion)
            P-->>Ad: Muestra el valor actual y pide confirmar de nuevo
        else N menor que reserved
            A-->>P: 409 STOCK_BELOW_RESERVED (reserved)
            P-->>Ad: "Hay R unidades reservadas en pagos en curso: el mínimo es R"
        end
    end
```

- Si N es igual al `on_hand` actual, no hay cambio ni movimiento: la API responde 200 sin tocar la base.
- El motivo por defecto de la edición rápida es `adjustment`. `breakage` y `return` se eligen en el detalle.

## 7. Cancelación de un pedido pagado y registro del reembolso

Son dos acciones separadas, con "reembolso pendiente" en el medio (R-ORDER-16, R-PAY-13).

```mermaid
sequenceDiagram
    autonumber
    actor Ad as Admin
    participant P as Panel
    participant A as API
    participant DB as DB
    participant MP as Panel de Mercado Pago

    Ad->>P: Cancelar pedido (paid, preparing o ready_for_pickup) con nota
    P->>A: POST admin/orders/code/cancel (note)
    A->>DB: BEGIN
    A->>DB: UPDATE orders_orders SET status = cancelled, cancel_reason = admin WHERE code AND status IN (paid, preparing, ready_for_pickup)
    alt Ninguna fila
        A->>DB: ROLLBACK
        A-->>P: 409 ORDER_INVALID_TRANSITION
    else Cancelado
        A->>DB: Por línea, on_hand + q, version + 1, movimiento cancellation (R-STOCK-16)
        A->>DB: Historial (actor admin, nota) y auditoría
        A->>DB: COMMIT
        A-->>P: 200. Pedido cancelado con pago approved
        P-->>Ad: Muestra "Reembolso pendiente"
    end

    Ad->>MP: Devuelve la plata a mano (fuera del sistema)
    Ad->>P: Registrar reembolso (nota, referencia opcional)
    P->>A: POST admin/orders/code/refund
    A->>DB: BEGIN
    A->>DB: UPDATE payments_payments SET status = refunded, refunded_at, refunded_by, nota WHERE order_id AND status = approved y pedido cancelled
    alt Ninguna fila
        A->>DB: ROLLBACK
        A-->>P: 409 REFUND_NOT_PENDING
    else Registrado
        A->>DB: Auditoría refund_registered. COMMIT
        A-->>P: 200. Pago refunded (P8)
    end
```

- La API **no llama a Mercado Pago** para reembolsar (Fase 1).
- El mismo registro de reembolso sirve para los pedidos `late_payment_no_stock` (flujo 5): ahí el stock nunca bajó.

## 8. Ingreso del admin con código y TOTP

```mermaid
sequenceDiagram
    autonumber
    actor Ad as Admin
    participant P as Panel
    participant A as API
    participant DB as DB
    participant E as Email

    Ad->>P: Email
    P->>A: POST auth/admin/code
    A->>DB: Intentos por email e IP. Si es admin activo, código de 6 dígitos (hash, 15 min)
    A->>E: Código (solo si la cuenta existe)
    A-->>P: 202 siempre igual (no revela si existe)
    Ad->>P: Código
    P->>A: POST auth/admin/verify-code
    alt Código correcto
        alt Admin sin TOTP
            A-->>P: 403 TOTP_SETUP_REQUIRED con un desafío temporal
            P->>A: POST auth/admin/totp/setup
            A-->>P: URI otpauth (el panel dibuja el QR)
            Ad->>P: Primer código TOTP
            P->>A: POST auth/admin/totp/confirm
            A->>DB: Guarda el secreto cifrado y 10 códigos de recuperación (hash)
            A-->>P: Códigos de recuperación (se muestran una sola vez)
        else Admin con TOTP
            A-->>P: 200 con un desafío temporal
            Ad->>P: Código TOTP o código de recuperación
            P->>A: POST auth/admin/second-factor
        end
        alt Segundo factor correcto
            A->>DB: Sesión (hash del id, 12 h)
            A-->>P: 200 con cookie HttpOnly y token CSRF
        else Incorrecto
            A-->>P: 422 TOTP_INVALID / RECOVERY_CODE_INVALID
        end
    else Código incorrecto, vencido o agotado
        A-->>P: 422 CODE_INVALID / CODE_EXPIRED / CODE_ATTEMPTS_EXCEEDED
    end
```

- Si un admin pierde el TOTP y los códigos de recuperación, otro admin con acceso al servidor corre `admin:reset-totp` (runbook en el prompt que lo implementa). Queda en la auditoría.
