import { z } from 'zod';

/**
 * Enums del dominio (docs/domain/modelo-de-datos.md). Son la fuente única:
 * los enums de Postgres se generan a partir de estos valores (ADR 0004).
 */

export const AccountKind = z.enum(['admin', 'customer']);
export type AccountKind = z.infer<typeof AccountKind>;

export const ActorType = z.enum(['admin', 'customer', 'system']);
export type ActorType = z.infer<typeof ActorType>;

export const OneTimeCodePurpose = z.enum(['email_verification', 'password_reset', 'admin_login']);
export type OneTimeCodePurpose = z.infer<typeof OneTimeCodePurpose>;

export const AuthAttemptScope = z.enum([
  'customer_login',
  'customer_code',
  'admin_code_request',
  'admin_code',
  'admin_second_factor',
  'password_reset_request',
  'tracking_lookup',
]);
export type AuthAttemptScope = z.infer<typeof AuthAttemptScope>;

export const MovementReason = z.enum(['adjustment', 'sale', 'return', 'breakage', 'cancellation']);
export type MovementReason = z.infer<typeof MovementReason>;

export const ReservationStatus = z.enum(['active', 'converted', 'released']);
export type ReservationStatus = z.infer<typeof ReservationStatus>;

export const OrderStatus = z.enum([
  'pending_payment',
  'paid',
  'preparing',
  'shipped',
  'ready_for_pickup',
  'delivered',
  'cancelled',
]);
export type OrderStatus = z.infer<typeof OrderStatus>;

export const CancelReason = z.enum([
  'expired',
  'payment_rejected',
  'abandoned',
  'admin',
  'late_payment_no_stock',
]);
export type CancelReason = z.infer<typeof CancelReason>;

export const PaymentStatus = z.enum([
  'pending',
  'in_process',
  'approved',
  'rejected',
  'refunded',
  'in_dispute',
]);
export type PaymentStatus = z.infer<typeof PaymentStatus>;

export const WebhookEventStatus = z.enum(['received', 'processed', 'failed', 'ignored']);
export type WebhookEventStatus = z.infer<typeof WebhookEventStatus>;

export const ShippingMethodKind = z.enum(['pickup', 'local_delivery', 'national_shipping']);
export type ShippingMethodKind = z.infer<typeof ShippingMethodKind>;

/** Modalidades de las terapias. Los valores reales son A VALIDAR. */
export const TherapyModality = z.enum(['in_person', 'remote']);
export type TherapyModality = z.infer<typeof TherapyModality>;

export const WithdrawalRequestStatus = z.enum(['received', 'in_review', 'resolved']);
export type WithdrawalRequestStatus = z.infer<typeof WithdrawalRequestStatus>;

/** Estado de stock derivado de `available` y del umbral `inventory.low_stock_threshold`. */
export const StockStatus = z.enum(['available', 'low', 'out']);
export type StockStatus = z.infer<typeof StockStatus>;

/** Todos los enums que se vuelven enums de Postgres, con el nombre del tipo en SQL. */
export const databaseEnums = {
  account_kind: AccountKind,
  actor_type: ActorType,
  one_time_code_purpose: OneTimeCodePurpose,
  auth_attempt_scope: AuthAttemptScope,
  movement_reason: MovementReason,
  reservation_status: ReservationStatus,
  order_status: OrderStatus,
  cancel_reason: CancelReason,
  payment_status: PaymentStatus,
  webhook_event_status: WebhookEventStatus,
  shipping_method_kind: ShippingMethodKind,
  therapy_modality: TherapyModality,
  withdrawal_request_status: WithdrawalRequestStatus,
} as const;
