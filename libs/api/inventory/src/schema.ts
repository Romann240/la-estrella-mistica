import {
  actorTypeEnum,
  idColumn,
  movementReasonEnum,
  reservationStatusEnum,
  timestamptz,
} from '@estrella/api/db';
import { sql } from 'drizzle-orm';
import { check, index, integer, pgTable, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core';

/**
 * Tablas del módulo inventory (ADR 0005). Todas las FK (variantes, pedidos y cuentas) son
 * entre módulos: están en la migración a mano, igual que la vista `inventory_availability_v`.
 */

export const inventoryStock = pgTable(
  'inventory_stock',
  {
    /** Una fila por variante (R-STOCK-02). */
    variantId: uuid('variant_id').primaryKey(),
    onHand: integer('on_hand').notNull().default(0),
    reserved: integer('reserved').notNull().default(0),
    /** Sube con todo cambio de `on_hand` o `reserved` (R-STOCK-07). */
    version: integer('version').notNull().default(0),
    updatedAt: timestamptz('updated_at').notNull().defaultNow(),
  },
  () => [
    // R-STOCK-03: nunca stock negativo ni reservas mayores al stock.
    check(
      'inventory_stock_quantities_check',
      sql`on_hand >= 0 AND reserved >= 0 AND reserved <= on_hand`,
    ),
    check('inventory_stock_version_check', sql`version >= 0`),
  ],
);

export const inventoryMovements = pgTable(
  'inventory_movements',
  {
    id: idColumn(),
    variantId: uuid('variant_id').notNull(),
    reason: movementReasonEnum('reason').notNull(),
    quantityBefore: integer('quantity_before').notNull(),
    quantityAfter: integer('quantity_after').notNull(),
    delta: integer('delta').notNull(),
    actorType: actorTypeEnum('actor_type').notNull(),
    actorAccountId: uuid('actor_account_id'),
    orderId: uuid('order_id'),
    note: text('note'),
    createdAt: timestamptz('created_at').notNull().defaultNow(),
  },
  (t) => [
    // R-STOCK-08: el movimiento cuadra.
    check(
      'inventory_movements_quantities_check',
      sql`quantity_before >= 0 AND quantity_after >= 0 AND delta <> 0 AND quantity_after = quantity_before + delta`,
    ),
    check(
      'inventory_movements_actor_check',
      sql`(actor_type = 'system') = (actor_account_id IS NULL)`,
    ),
    // R-STOCK-09: venta y cancelación llevan pedido.
    check(
      'inventory_movements_order_check',
      sql`reason NOT IN ('sale', 'cancellation') OR order_id IS NOT NULL`,
    ),
    index('inventory_movements_variant_created_idx').on(t.variantId, t.createdAt.desc()),
    index('inventory_movements_order_idx').on(t.orderId),
  ],
);

export const inventoryReservations = pgTable(
  'inventory_reservations',
  {
    id: idColumn(),
    orderId: uuid('order_id').notNull(),
    variantId: uuid('variant_id').notNull(),
    quantity: integer('quantity').notNull(),
    status: reservationStatusEnum('status').notNull().default('active'),
    expiresAt: timestamptz('expires_at').notNull(),
    convertedAt: timestamptz('converted_at'),
    releasedAt: timestamptz('released_at'),
    createdAt: timestamptz('created_at').notNull().defaultNow(),
  },
  (t) => [
    check('inventory_reservations_quantity_check', sql`quantity > 0`),
    check(
      'inventory_reservations_converted_check',
      sql`(status = 'converted') = (converted_at IS NOT NULL)`,
    ),
    check(
      'inventory_reservations_released_check',
      sql`(status = 'released') = (released_at IS NOT NULL)`,
    ),
    // R-STOCK-12: como mucho una reserva activa por pedido y variante.
    uniqueIndex('inventory_reservations_active_key')
      .on(t.orderId, t.variantId)
      .where(sql`status = 'active'`),
    index('inventory_reservations_active_expires_idx')
      .on(t.expiresAt)
      .where(sql`status = 'active'`),
    index('inventory_reservations_active_variant_idx')
      .on(t.variantId)
      .where(sql`status = 'active'`),
  ],
);
