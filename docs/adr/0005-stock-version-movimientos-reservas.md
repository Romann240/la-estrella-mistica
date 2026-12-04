# 0005 · Stock: tabla con `version`, movimientos y reservas

- **Estado:** aceptada
- **Fecha:** 2026-12-03
- **Reglas:** `R-STOCK-*` en [`../domain/reglas.md`](../domain/reglas.md)

## Contexto

El stock lo editan admins (en cualquier momento, desde la tabla) y lo consumen pedidos en paralelo. Ningún flujo puede dejar stock negativo, pisar una edición concurrente ni descontar dos veces. El stock tiene que poder auditarse: quién lo cambió, por qué y cuándo.

## Decisión

- **La unidad de stock es la variante** (D5). Todo producto tiene al menos una.
- **`inventory_stock`** (una fila por variante) con `on_hand` (físico), `reserved` y `version` (D7):
  - `CHECK (on_hand >= 0 AND reserved >= 0 AND reserved <= on_hand)`.
  - Disponible = `on_hand - reserved`. Es lo que ve el cliente.
- **Edición del admin con bloqueo optimista:** `UPDATE … SET on_hand = :nuevo, version = version + 1 WHERE variant_id = :id AND version = :esperada AND :nuevo >= reserved`. Si no afecta filas, se relee y se responde `STOCK_VERSION_CONFLICT` (409, con el valor actual) o `STOCK_BELOW_RESERVED` (con la cantidad reservada).
- **`inventory_movements`** registra cada cambio de `on_hand` (antes, después, delta, motivo, actor, pedido y fecha), **en la misma transacción** (D8). Motivos: `adjustment`, `sale`, `return`, `breakage` y `cancellation`.
- **`inventory_reservations`** (D9): se reserva al crear el pedido con `UPDATE … SET reserved = reserved + :q WHERE on_hand - reserved >= :q`, por la duración de `settings` (30 minutos). Estados `active`, `converted` y `released`.
  - Convertir: baja `on_hand` y `reserved`, y escribe un movimiento `sale`.
  - Liberar: baja solo `reserved`, sin movimiento (no cambia lo físico).

## Alternativas descartadas

- **Comparar contra el valor anterior** (`WHERE on_hand = :anterior`): sufre el problema ABA (otro cambio deja el mismo número y la edición pasa como si nada).
- **`SELECT … FOR UPDATE` en la edición del admin:** bloquea filas mientras el admin piensa; el optimista es más simple y suficiente.
- **Stock como columna del producto o de la variante:** mezcla datos de catálogo con datos de alta concurrencia y complica la auditoría.
- **Descontar el stock recién al aprobarse el pago, sin reservas:** permite vender lo que ya no hay mientras el cliente paga.

## Consecuencias

- `version` cambia con **cualquier** cambio de `on_hand` o `reserved`, también los de reservas: si un cliente reserva mientras el admin edita, el admin recibe un 409 y ve el valor actual. Es deliberado: nunca se pisa en silencio.
- Hacen falta tests de concurrencia con escrituras en paralelo (prompt 06).
- El historial de stock es completo y se puede reconstruir `on_hand` sumando movimientos.
