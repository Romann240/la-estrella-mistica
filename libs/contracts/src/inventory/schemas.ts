import { z } from 'zod';
import { ActorType, MovementReason, StockStatus } from '../common/enums';
import { Email, Id, IsoDateTime, OrderCode } from '../common/primitives';

/** Stock de una variante, como lo ve el panel (R-STOCK-04: `available = onHand - reserved`). */
export const StockLevel = z.object({
  variantId: Id,
  onHand: z.int().min(0),
  reserved: z.int().min(0),
  available: z.int().min(0),
  version: z.int().min(0),
  stockStatus: StockStatus,
  updatedAt: IsoDateTime,
});
export type StockLevel = z.infer<typeof StockLevel>;

/** Motivos que elige el admin al editar el stock. `sale` y `cancellation` los registra el sistema (R-STOCK-09). */
export const AdminMovementReason = z.enum(['adjustment', 'breakage', 'return']);
export type AdminMovementReason = z.infer<typeof AdminMovementReason>;

/**
 * `PATCH admin/stock/:variantId` (R-STOCK-05 y R-STOCK-06): fija `onHand` con bloqueo optimista.
 * Si la versión cambió: `STOCK_VERSION_CONFLICT`; si queda por debajo de lo reservado: `STOCK_BELOW_RESERVED`.
 */
export const UpdateStockBody = z.strictObject({
  expectedVersion: z.int().min(0),
  onHand: z.int().min(0).max(1_000_000),
  reason: AdminMovementReason.default('adjustment'),
  note: z.string().trim().max(2_000).nullable().optional(),
});
export type UpdateStockBody = z.infer<typeof UpdateStockBody>;

/** Movimiento de stock (`inventory_movements`, R-STOCK-08). */
export const StockMovement = z.object({
  id: Id,
  variantId: Id,
  productName: z.string(),
  variantLabel: z.string(),
  sku: z.string(),
  reason: MovementReason,
  quantityBefore: z.int().min(0),
  quantityAfter: z.int().min(0),
  delta: z.int(),
  actorType: ActorType,
  /** Null cuando el actor es el sistema. */
  actor: z.object({ id: Id, email: Email }).nullable(),
  orderCode: OrderCode.nullable(),
  note: z.string().nullable(),
  createdAt: IsoDateTime,
});
export type StockMovement = z.infer<typeof StockMovement>;
