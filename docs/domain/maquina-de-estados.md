# Máquinas de estados

Hay **dos máquinas separadas** (R-ORDER-01): la del pedido (`orders_orders.status`) y la del pago (`payments_payments.status`). Se implementan como datos con funciones puras en `libs/contracts` (`orderTransitions`, `checkOrderTransition`, `canTransition` y `nextActions` en `src/orders/state-machine.ts`; `paymentStatuses`, `paymentTransitions` y `canPaymentTransition` en `src/payments/state-machine.ts`), con tests que recorren la matriz completa.

Toda transición del pedido:

- se hace con `UPDATE orders_orders SET status = :hacia … WHERE id = :id AND status = :desde` (si no afecta filas, `ORDER_INVALID_TRANSITION`);
- escribe una fila en `orders_status_history` en la misma transacción (R-ORDER-19);
- aplica sus efectos de stock en la misma transacción.

## Pedido

```mermaid
stateDiagram-v2
    [*] --> pending_payment: cliente crea el pedido (reserva)
    pending_payment --> paid: pago aprobado (webhook o barrido)
    pending_payment --> cancelled: expired / payment_rejected / abandoned
    paid --> preparing: admin
    preparing --> shipped: admin (envío local o correo)
    preparing --> ready_for_pickup: admin (retiro)
    shipped --> delivered: admin
    ready_for_pickup --> delivered: admin
    paid --> cancelled: admin (reembolso pendiente)
    preparing --> cancelled: admin (reembolso pendiente)
    ready_for_pickup --> cancelled: admin (reembolso pendiente)
    cancelled --> paid: pago tardío con stock (excepción, sistema)
    cancelled --> cancelled: pago tardío sin stock (late_payment_no_stock)
    delivered --> [*]
    cancelled --> [*]
```

### Transiciones del pedido

| # | Desde | Hacia | Quién la dispara | Condición | Efectos |
| --- | --- | --- | --- | --- | --- |
| O1 | (nada) | `pending_payment` | Cliente | Email verificado; carrito no vacío con productos y variantes activos; envío cotizable y sin productos "solo retiro" si se envía; stock disponible para todas las líneas; `Idempotency-Key` | **Reserva** todas las líneas (`expires_at = now() + reservation_minutes`); crea el pago en `pending` y la preferencia de Mercado Pago; copia datos del cliente, dirección y líneas; historial. Sin email |
| O2 | `pending_payment` | `paid` | Webhook o barrido | Pago verificado `approved`, con monto y moneda correctos; reservas `active` (aunque su `expires_at` haya pasado, R-STOCK-15) | **Convierte** las reservas: baja `on_hand` y `reserved`, movimiento `sale`; `paid_at`; email "recibimos tu pago"; historial |
| O3 | `pending_payment` | `cancelled` (`expired`) | Barrido | `expires_at` vencido y la conciliación con Mercado Pago no encontró un pago aprobado | **Libera** las reservas (sin movimiento); historial. Sin email |
| O4 | `pending_payment` | `cancelled` (`payment_rejected`) | Barrido | Igual que O3, pero el último pago del pedido fue `rejected` | Libera las reservas; historial |
| O5 | `pending_payment` | `cancelled` (`abandoned`) | Cliente | El cliente cancela su pedido pendiente; la conciliación no encontró un pago aprobado | Libera las reservas en el momento; historial |
| O6 | `paid` | `preparing` | Admin | — | Historial |
| O7 | `preparing` | `shipped` | Admin | Método `local_delivery` o `national_shipping`. Con `national_shipping`, número de seguimiento obligatorio (R-ORDER-21) | Guarda `tracking_number` y `shipped_at`; historial |
| O8 | `preparing` | `ready_for_pickup` | Admin | Método `pickup` | Historial |
| O9 | `shipped` | `delivered` | Admin | — | `delivered_at`; historial |
| O10 | `ready_for_pickup` | `delivered` | Admin | — | `delivered_at`; historial |
| O11 | `paid`, `preparing` o `ready_for_pickup` | `cancelled` (`admin`) | Admin | Nota obligatoria | **Devuelve el stock**: sube `on_hand` con un movimiento `cancellation` por línea; el pago queda `approved` → **reembolso pendiente**; historial; auditoría |
| O12 | `cancelled` (`expired`, `payment_rejected` o `abandoned`) | `paid` | Webhook o barrido (solo sistema) | Pago tardío verificado `approved`, monto y moneda correctos, y **hay stock** para todas las líneas | Reserva de nuevo y convierte en la misma transacción (movimiento `sale`); limpia `cancel_reason`; `paid_at`; email "recibimos tu pago"; historial |
| O13 | `cancelled` (`expired`, `payment_rejected` o `abandoned`) | `cancelled` (`late_payment_no_stock`) | Webhook o barrido (solo sistema) | Pago tardío verificado `approved`, pero **no hay stock** | Sin efecto de stock; cambia el motivo; pago `approved` → **reembolso pendiente**; alerta en el panel; historial |

Todo lo que no está en la tabla responde `ORDER_INVALID_TRANSITION`. En particular:

- `delivered` es terminal. Las devoluciones son un ajuste de stock con motivo `return` (R-STOCK-17).
- No se cancela desde `shipped`.
- Desde `cancelled` solo salen O12 y O13, y nunca por un admin ni un cliente.

**Reembolso pendiente** no es un estado: es la combinación pedido `cancelled` + pago `approved`. Se resuelve al registrar el reembolso (P8).

### Acciones por estado (para el panel)

| Estado | Acciones del admin |
| --- | --- |
| `pending_payment` | Ninguna (espera el pago o el vencimiento) |
| `paid` | Pasar a "En preparación" · Cancelar |
| `preparing` | Marcar enviado (con seguimiento) o listo para retirar, según el método · Cancelar |
| `shipped` | Marcar entregado |
| `ready_for_pickup` | Marcar entregado · Cancelar |
| `delivered` | Ninguna (devolución por stock) |
| `cancelled` con pago `approved` | Registrar reembolso |

## Pago

```mermaid
stateDiagram-v2
    [*] --> pending: se crea con el pedido (preferencia sin pago)
    pending --> in_process: Mercado Pago pending / in_process / authorized
    pending --> approved: Mercado Pago approved
    pending --> rejected: Mercado Pago rejected / cancelled
    in_process --> approved
    in_process --> rejected
    rejected --> in_process: reintento en la misma preferencia
    rejected --> approved: reintento en la misma preferencia
    pending --> in_dispute: monto o moneda distintos
    in_process --> in_dispute: monto o moneda distintos
    approved --> in_dispute: contracargo o mediación
    in_dispute --> approved: disputa resuelta a favor
    in_dispute --> refunded: disputa resuelta en contra / reembolso
    approved --> refunded: admin registra el reembolso
    refunded --> [*]
```

### Transiciones del pago

| # | Desde | Hacia | Quién la dispara | Condición | Efectos |
| --- | --- | --- | --- | --- | --- |
| P1 | (nada) | `pending` | Cliente (al crear el pedido) | Pedido creado (O1) | Guarda `preference_id` |
| P2 | `pending` o `rejected` | `in_process` | Webhook o barrido | Mercado Pago informa `pending`, `in_process` o `authorized` | Guarda el id y el estado de Mercado Pago. El pedido no cambia |
| P3 | `pending`, `in_process` o `rejected` | `approved` | Webhook o barrido | Mercado Pago informa `approved`, con el monto igual al total y moneda `ARS` | `approved_at`. Dispara O2, O12 u O13 según el pedido |
| P4 | `pending` o `in_process` | `rejected` | Webhook o barrido | Mercado Pago informa `rejected` o `cancelled` | El pedido **no** se cancela (R-ORDER-14); al vencer, el motivo es `payment_rejected` |
| P5 | `pending` o `in_process` | `in_dispute` | Webhook o barrido | Mercado Pago informa `approved` pero el monto o la moneda no coinciden (R-PAY-09) | El pedido no se aprueba; alerta en el panel |
| P6 | `approved` | `in_dispute` | Webhook o barrido | Mercado Pago informa `charged_back` o `in_mediation` | Alerta en el panel; el pedido no cambia solo |
| P7 | `in_dispute` | `approved` o `refunded` | Webhook o barrido | Mercado Pago informa la resolución (a verificar en el 07) | Alerta resuelta; si queda `refunded`, el admin decide qué hacer con el pedido |
| P8 | `approved` | `refunded` | Admin | Pedido `cancelled` (reembolso pendiente). Nota obligatoria y referencia opcional | `refunded_at`, actor, nota; auditoría. No llama a Mercado Pago. Si el pedido estaba `cancelled`, el stock ya volvió en O11 (o nunca bajó en O13) |

Un webhook que trae el mismo estado que ya tenemos no tiene efecto. Un estado que no encaja en la tabla se registra en el evento del webhook y genera una alerta, sin cambiar nada.

## Mapeo de estados de Mercado Pago

**Intención documentada; el mapeo exacto se verifica contra la documentación oficial en el prompt de pagos (07-BACK).**

| Estado de Mercado Pago | Nuestro estado |
| --- | --- |
| (sin pago todavía) | `pending` |
| `pending`, `in_process`, `authorized` | `in_process` |
| `approved` | `approved` (o `in_dispute` si el monto o la moneda no coinciden) |
| `rejected`, `cancelled` | `rejected` |
| `refunded` | `refunded` |
| `charged_back`, `in_mediation` | `in_dispute` |

## Cómo se ve cada combinación en la tienda y en el panel

| Pedido | Pago | Cliente ve | Panel ve |
| --- | --- | --- | --- |
| `pending_payment` | `pending` / `in_process` | "Esperando la confirmación del pago" | Pendiente de pago |
| `pending_payment` | `rejected` | "El pago fue rechazado. Podés volver a intentarlo" | Pendiente de pago (rechazado) |
| `paid` … `delivered` | `approved` | El estado del pedido | El estado del pedido |
| `cancelled` | `pending` / `rejected` | "El pedido venció sin pagarse" o "Cancelaste el pedido" | Cancelado |
| `cancelled` | `approved` | "Cancelamos tu pedido; te vamos a devolver el dinero" | **Reembolso pendiente** |
| `cancelled` | `refunded` | "Te devolvimos el dinero" | Reembolsado |
| cualquiera | `in_dispute` | El estado del pedido | **Alerta: pago en disputa** |

Los textos de la tienda son de ejemplo y quedan `A VALIDAR`.
