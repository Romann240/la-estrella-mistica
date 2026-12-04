# 0006 · Pagos con Mercado Pago Checkout Pro detrás de `PaymentGateway`

- **Estado:** aceptada (los detalles de la API de Mercado Pago, **a verificar en el prompt de pagos**, el 07-BACK)
- **Fecha:** 2026-12-03
- **Reglas:** `R-PAY-*` y `R-ORDER-*` en [`../domain/reglas.md`](../domain/reglas.md)

## Contexto

En la Fase 1 la tienda cobra online. La confirmación del pedido la da el pago aprobado, no el admin. Los datos de tarjeta no pueden pasar por nuestro servidor, y un webhook perdido o falsificado no puede dejar un pedido mal.

## Decisión

- **Checkout Pro (redirección)** detrás de una interfaz `PaymentGateway` (D11):
  - Solo medios al instante: se excluyen los tipos de pago en efectivo (`ticket`) y cajero (`atm`).
  - La preferencia vence junto con la reserva: `expiration_date_to = orders_orders.expires_at` (30 minutos).
  - `external_reference` = id del pedido.
- **Confirmación** (D12):
  - Webhook verificado por firma (`x-signature`, HMAC-SHA256). Firma inválida: 401 y ningún efecto.
  - **Nunca se le cree al cuerpo:** siempre se consulta el pago por id con `getPayment(id)`.
  - Los eventos se deduplican en `payments_webhook_events`.
  - **Barrido de vencimientos** cada minuto (`pg_try_advisory_lock`): antes de cancelar un pedido vencido, concilia con Mercado Pago buscando por `external_reference`.
  - **Reintento de webhooks fallidos** cada 10 minutos, con otro advisory lock.
- **Pago aprobado tarde** (D13): si la reserva ya venció, se intenta reservar de nuevo. Si hay stock, el pedido pasa a `paid` (incluso desde `cancelled`, por la transición de excepción). Si no, queda `cancelled` con motivo `late_payment_no_stock`, el pago `approved` y el panel lo muestra como **reembolso pendiente**.
- **Reembolsos manuales** (D14): el admin devuelve la plata desde Mercado Pago y lo registra en el panel (nota, actor y referencia). El pago pasa a `refunded`. No se llama a Mercado Pago.
- **Un pago por pedido** (`payments_payments.order_id` único). Los reintentos dentro de la misma preferencia actualizan esa fila.
- **Mapeo de estados** (intención, **a verificar**): `approved` → `approved`; `pending`, `in_process` y `authorized` → `in_process`; `rejected` y `cancelled` → `rejected`; `refunded` → `refunded`; `charged_back` e `in_mediation` → `in_dispute`. Nuestro `pending` es el estado inicial, antes de que exista un pago en Mercado Pago.
- **Monto o moneda distintos** del total del pedido: el pago queda `in_dispute` y el pedido no se aprueba.

## Alternativas descartadas

- **Checkout API / Bricks (tarjeta embebida):** más superficie de integración y de cumplimiento; el beneficio de no redirigir no compensa en la Fase 1.
- **Creerle al cuerpo del webhook:** cualquiera que conozca la URL podría aprobar pedidos.
- **Confirmación manual del admin:** es lo que hacía la v1 y es justo lo que se quiere sacar.
- **Reembolsos automáticos por API:** quedan para la Fase 2.

## Consecuencias

- Hace falta una URL pública con HTTPS para el webhook: staging tiene la suya (prompt 09).
- En desarrollo y tests se usa un **servidor falso de Mercado Pago** (ADR 0009). El sandbox real solo con aprobación explícita.
- Los nombres exactos de campos, el formato del manifiesto de la firma y el mapeo de estados son **a verificar en el prompt de pagos** contra la documentación oficial.
- Pueden existir pedidos cancelados con plata cobrada: el panel tiene que mostrarlos como reembolso pendiente hasta registrarlo.
