import { z } from 'zod';
import {
  ActorType,
  CancelReason,
  OrderStatus,
  PaymentStatus,
  ShippingMethodKind,
  WithdrawalRequestStatus,
} from '../common/enums';
import {
  Cents,
  Email,
  Id,
  IsoDateTime,
  OrderCode,
  Phone,
  RequiredNote,
  ShortText,
  TrackingToken,
} from '../common/primitives';
import { AddressInput, AddressSnapshot } from '../customers/schemas';
import { AdminPayment } from '../payments/schemas';
import { CartLine } from '../shipping/schemas';
import { AdminOrderAction, AdminTransitionTarget } from './state-machine';

// --- Alta del pedido (O1, flujo 2) ------------------------------------------------------

/** Header obligatorio de `POST orders` (R-ORDER-08). Si falta, la API responde `IDEMPOTENCY_KEY_MISSING`. */
export const IDEMPOTENCY_KEY_HEADER = 'idempotency-key';
export const IdempotencyKeyHeaders = z.object({
  [IDEMPOTENCY_KEY_HEADER]: z.string().min(8).max(255),
});

/** Cómo se entrega: con retiro no va dirección; con envío, sí. */
export const OrderDelivery = z.discriminatedUnion('method', [
  z.strictObject({ method: z.literal('pickup') }),
  z.strictObject({
    method: z.enum(['local_delivery', 'national_shipping']),
    address: AddressInput,
    /** Guarda la dirección como principal de la cuenta. */
    saveAsDefault: z.boolean().default(false),
  }),
]);
export type OrderDelivery = z.input<typeof OrderDelivery>;

/**
 * `POST orders`. Sin montos: los calcula el servidor (R-ORDER-05).
 * Un carrito vacío pasa el esquema y responde `CART_EMPTY` (R-ORDER-09).
 */
export const CreateOrderBody = z.strictObject({
  items: z.array(CartLine).max(100),
  delivery: OrderDelivery,
});
export type CreateOrderBody = z.input<typeof CreateOrderBody>;

// --- El pedido para el cliente ----------------------------------------------------------

/** Línea con la copia de nombre, etiqueta, SKU y precio (R-ORDER-07). */
export const OrderItem = z.object({
  productId: Id,
  productName: z.string(),
  variantLabel: z.string(),
  sku: z.string(),
  unitPriceCents: Cents,
  quantity: z.int().min(1),
  lineTotalCents: Cents,
});
export type OrderItem = z.infer<typeof OrderItem>;

/** Cambio de estado visible para el cliente (sin actor ni notas). */
export const PublicStatusEvent = z.object({ status: OrderStatus, at: IsoDateTime });
export type PublicStatusEvent = z.infer<typeof PublicStatusEvent>;

export const ShippingMethodSnapshot = z.object({ kind: ShippingMethodKind, name: z.string() });

const orderAmounts = {
  subtotalCents: Cents,
  shippingCents: Cents,
  totalCents: Cents,
  currency: z.literal('ARS'),
};

const orderDates = {
  createdAt: IsoDateTime,
  /** Vence la reserva y la preferencia de pago. */
  expiresAt: IsoDateTime,
  paidAt: IsoDateTime.nullable(),
  shippedAt: IsoDateTime.nullable(),
  deliveredAt: IsoDateTime.nullable(),
  cancelledAt: IsoDateTime.nullable(),
};

export const CustomerOrder = z.object({
  code: OrderCode,
  status: OrderStatus,
  cancelReason: CancelReason.nullable(),
  paymentStatus: PaymentStatus,
  shippingMethod: ShippingMethodSnapshot,
  shippingAddress: AddressSnapshot.nullable(),
  items: z.array(OrderItem).min(1),
  ...orderAmounts,
  /** Para armar el link público de seguimiento. */
  trackingToken: TrackingToken,
  trackingNumber: z.string().nullable(),
  ...orderDates,
  history: z.array(PublicStatusEvent),
});
export type CustomerOrder = z.infer<typeof CustomerOrder>;

export const CustomerOrderSummary = z.object({
  code: OrderCode,
  status: OrderStatus,
  paymentStatus: PaymentStatus,
  totalCents: Cents,
  itemsCount: z.int().min(1),
  createdAt: IsoDateTime,
});
export type CustomerOrderSummary = z.infer<typeof CustomerOrderSummary>;

/** Respuesta de `POST orders`: el pedido y la URL de Checkout Pro a la que redirige la tienda. */
export const CreateOrderResult = z.object({ order: CustomerOrder, checkoutUrl: z.url() });
export type CreateOrderResult = z.infer<typeof CreateOrderResult>;

export const CheckoutResult = z.object({ checkoutUrl: z.url() });
export type CheckoutResult = z.infer<typeof CheckoutResult>;

/** Seguimiento público: sin datos personales (R-ORDER-12). */
export const Tracking = z.object({
  code: OrderCode,
  status: OrderStatus,
  shippingMethodKind: ShippingMethodKind,
  trackingNumber: z.string().nullable(),
  history: z.array(PublicStatusEvent),
});
export type Tracking = z.infer<typeof Tracking>;

// --- Arrepentimiento (R-LEGAL-02) -------------------------------------------------------

export const WithdrawalRequestBody = z.strictObject({
  /** Lo que escribe la persona; puede no coincidir con un pedido. */
  orderCode: z.string().trim().min(1).max(20),
  fullName: ShortText,
  email: Email,
  phone: Phone.nullable().default(null),
  message: z.string().trim().max(2_000).nullable().default(null),
});
export type WithdrawalRequestBody = z.input<typeof WithdrawalRequestBody>;

export const WithdrawalRequestReceipt = z.object({ id: Id, createdAt: IsoDateTime });
export type WithdrawalRequestReceipt = z.infer<typeof WithdrawalRequestReceipt>;

export const AdminWithdrawalRequest = z.object({
  id: Id,
  orderCode: z.string(),
  /** El pedido, si el código coincide con uno. */
  matchedOrderCode: OrderCode.nullable(),
  fullName: z.string(),
  email: Email,
  phone: z.string().nullable(),
  message: z.string().nullable(),
  status: WithdrawalRequestStatus,
  createdAt: IsoDateTime,
  resolvedAt: IsoDateTime.nullable(),
});
export type AdminWithdrawalRequest = z.infer<typeof AdminWithdrawalRequest>;

export const UpdateWithdrawalRequestBody = z.strictObject({ status: WithdrawalRequestStatus });
export type UpdateWithdrawalRequestBody = z.infer<typeof UpdateWithdrawalRequestBody>;

// --- Panel ------------------------------------------------------------------------------

export const AdminOrderSummary = z.object({
  code: OrderCode,
  status: OrderStatus,
  cancelReason: CancelReason.nullable(),
  paymentStatus: PaymentStatus,
  /** Pedido cancelado con el pago aprobado (R-ORDER-16). */
  refundPending: z.boolean(),
  customerName: z.string(),
  customerEmail: Email,
  shippingMethodKind: ShippingMethodKind,
  totalCents: Cents,
  itemsCount: z.int().min(1),
  createdAt: IsoDateTime,
});
export type AdminOrderSummary = z.infer<typeof AdminOrderSummary>;

/** Cambio de estado con actor y nota (`orders_status_history`, R-ORDER-19). */
export const AdminStatusEvent = z.object({
  fromStatus: OrderStatus.nullable(),
  toStatus: OrderStatus,
  cancelReason: CancelReason.nullable(),
  actorType: ActorType,
  actor: z.object({ id: Id, email: Email }).nullable(),
  note: z.string().nullable(),
  at: IsoDateTime,
});
export type AdminStatusEvent = z.infer<typeof AdminStatusEvent>;

export const AdminOrder = z.object({
  code: OrderCode,
  status: OrderStatus,
  cancelReason: CancelReason.nullable(),
  refundPending: z.boolean(),
  /** Lo que el panel ofrece hacer ahora (`nextActions`). */
  nextActions: z.array(AdminOrderAction),
  /** Copia de los datos del cliente al crear el pedido (R-ORDER-07). */
  customer: z.object({ id: Id, fullName: z.string(), email: Email, phone: z.string() }),
  shippingMethod: ShippingMethodSnapshot,
  shippingAddress: AddressSnapshot.nullable(),
  items: z.array(OrderItem).min(1),
  ...orderAmounts,
  trackingNumber: z.string().nullable(),
  ...orderDates,
  payment: AdminPayment,
  history: z.array(AdminStatusEvent),
});
export type AdminOrder = z.infer<typeof AdminOrder>;

/** `POST admin/orders/:code/transition` (O6 a O10). El seguimiento es obligatorio con correo (R-ORDER-21). */
export const AdminTransitionBody = z.strictObject({
  to: AdminTransitionTarget,
  trackingNumber: z.string().trim().min(1).max(100).nullable().default(null),
  note: z.string().trim().max(2_000).nullable().default(null),
});
export type AdminTransitionBody = z.input<typeof AdminTransitionBody>;

/** `POST admin/orders/:code/cancel` (O11): nota obligatoria; el stock vuelve (R-STOCK-16). */
export const AdminCancelOrderBody = z.strictObject({ note: RequiredNote });
export type AdminCancelOrderBody = z.infer<typeof AdminCancelOrderBody>;

/** `POST admin/orders/:code/refund` (P8, R-PAY-13): el reembolso ya se hizo a mano en Mercado Pago. */
export const AdminRefundBody = z.strictObject({
  note: RequiredNote,
  reference: z.string().trim().max(100).nullable().default(null),
});
export type AdminRefundBody = z.input<typeof AdminRefundBody>;

/** Alertas del inicio del panel (R-PAY-14, flujo 5). */
export const DashboardAlertKind = z.enum([
  'refund_pending',
  'payment_in_dispute',
  'late_payment_no_stock',
]);
export type DashboardAlertKind = z.infer<typeof DashboardAlertKind>;

export const Dashboard = z.object({
  /** Cantidad de pedidos por estado; están todos los estados. */
  ordersByStatus: z.record(OrderStatus, z.int().min(0)),
  alerts: z.array(z.object({ kind: DashboardAlertKind, orderCode: OrderCode, at: IsoDateTime })),
  lowStockVariants: z.int().min(0),
  outOfStockVariants: z.int().min(0),
  pendingWithdrawalRequests: z.int().min(0),
});
export type Dashboard = z.infer<typeof Dashboard>;
