import { z } from 'zod';
import {
  type ActorType,
  type CancelReason,
  type OrderStatus,
  type PaymentStatus,
  type ShippingMethodKind,
} from '../common/enums';
import type { ErrorCode } from '../common/errors';

/**
 * Máquina de estados del pedido (docs/domain/maquina-de-estados.md, R-ORDER-02).
 * Los ids (`O1`…`O13`) son los de la tabla de transiciones.
 */

/** Motivos de cancelación que admiten un pago tardío (O12 y O13, R-ORDER-17). */
export const LATE_PAYMENT_CANCEL_REASONS = [
  'expired',
  'payment_rejected',
  'abandoned',
] as const satisfies readonly CancelReason[];

export interface OrderTransition {
  readonly id: `O${number}`;
  readonly from: OrderStatus;
  readonly to: OrderStatus;
  readonly actors: readonly ActorType[];
  /** Si `to` es `cancelled`: el motivo con el que queda. */
  readonly cancelReason?: CancelReason;
  /** Si `from` es `cancelled`: los motivos actuales que habilitan la transición. */
  readonly fromCancelReasons?: readonly CancelReason[];
  /** Métodos de entrega para los que aplica (R-ORDER-03). Sin valor: todos. */
  readonly methods?: readonly ShippingMethodKind[];
  /** Métodos que exigen número de seguimiento (R-ORDER-21). */
  readonly trackingNumberRequiredFor?: readonly ShippingMethodKind[];
  /** Exige nota (R-ORDER-16). */
  readonly noteRequired?: boolean;
}

/** O1: el cliente crea el pedido. No es una transición entre estados: el pedido nace así (R-ORDER-10). */
export const ORDER_INITIAL_STATUS = 'pending_payment' as const satisfies OrderStatus;

export const orderTransitions: readonly OrderTransition[] = [
  { id: 'O2', from: 'pending_payment', to: 'paid', actors: ['system'] },
  {
    id: 'O3',
    from: 'pending_payment',
    to: 'cancelled',
    actors: ['system'],
    cancelReason: 'expired',
  },
  {
    id: 'O4',
    from: 'pending_payment',
    to: 'cancelled',
    actors: ['system'],
    cancelReason: 'payment_rejected',
  },
  {
    id: 'O5',
    from: 'pending_payment',
    to: 'cancelled',
    actors: ['customer'],
    cancelReason: 'abandoned',
  },
  { id: 'O6', from: 'paid', to: 'preparing', actors: ['admin'] },
  {
    id: 'O7',
    from: 'preparing',
    to: 'shipped',
    actors: ['admin'],
    methods: ['local_delivery', 'national_shipping'],
    trackingNumberRequiredFor: ['national_shipping'],
  },
  { id: 'O8', from: 'preparing', to: 'ready_for_pickup', actors: ['admin'], methods: ['pickup'] },
  { id: 'O9', from: 'shipped', to: 'delivered', actors: ['admin'] },
  { id: 'O10', from: 'ready_for_pickup', to: 'delivered', actors: ['admin'] },
  {
    id: 'O11',
    from: 'paid',
    to: 'cancelled',
    actors: ['admin'],
    cancelReason: 'admin',
    noteRequired: true,
  },
  {
    id: 'O11',
    from: 'preparing',
    to: 'cancelled',
    actors: ['admin'],
    cancelReason: 'admin',
    noteRequired: true,
  },
  {
    id: 'O11',
    from: 'ready_for_pickup',
    to: 'cancelled',
    actors: ['admin'],
    cancelReason: 'admin',
    noteRequired: true,
  },
  {
    id: 'O12',
    from: 'cancelled',
    to: 'paid',
    actors: ['system'],
    fromCancelReasons: LATE_PAYMENT_CANCEL_REASONS,
  },
  {
    id: 'O13',
    from: 'cancelled',
    to: 'cancelled',
    actors: ['system'],
    fromCancelReasons: LATE_PAYMENT_CANCEL_REASONS,
    cancelReason: 'late_payment_no_stock',
  },
];

/** Estados sin salida (R-ORDER-18). `cancelled` solo sale por O12 y O13, que dispara el sistema. */
export const TERMINAL_ORDER_STATUSES = [
  'delivered',
  'cancelled',
] as const satisfies readonly OrderStatus[];

export interface OrderTransitionContext {
  actor: ActorType;
  shippingMethodKind: ShippingMethodKind;
  /** Motivo actual, si el pedido ya está cancelado. */
  currentCancelReason?: CancelReason | null;
  /** Motivo con el que se cancela, si `to` es `cancelled`. */
  cancelReason?: CancelReason | null;
  trackingNumber?: string | null;
  note?: string | null;
}

export type OrderTransitionRejection =
  | 'not_in_machine'
  | 'cancel_reason'
  | 'actor'
  | 'shipping_method'
  | 'tracking_number_required'
  | 'note_required';

export type OrderTransitionCheck =
  | { allowed: true; transition: OrderTransition }
  | { allowed: false; rejection: OrderTransitionRejection; errorCode: ErrorCode };

const rejectionErrorCode: Record<OrderTransitionRejection, ErrorCode> = {
  not_in_machine: 'ORDER_INVALID_TRANSITION',
  cancel_reason: 'ORDER_INVALID_TRANSITION',
  actor: 'ORDER_INVALID_TRANSITION',
  shipping_method: 'ORDER_INVALID_TRANSITION',
  tracking_number_required: 'TRACKING_NUMBER_REQUIRED',
  note_required: 'VALIDATION_FAILED',
};

function reject(rejection: OrderTransitionRejection): OrderTransitionCheck {
  return { allowed: false, rejection, errorCode: rejectionErrorCode[rejection] };
}

const filled = (value: string | null | undefined) => (value ?? '').trim().length > 0;

/** Explica si se permite pasar de `from` a `to` y, si no, por qué y con qué `code` responder. */
export function checkOrderTransition(
  from: OrderStatus,
  to: OrderStatus,
  ctx: OrderTransitionContext,
): OrderTransitionCheck {
  let candidates = orderTransitions.filter((t) => t.from === from && t.to === to);
  if (candidates.length === 0) return reject('not_in_machine');

  if (to === 'cancelled') {
    candidates = candidates.filter((t) => t.cancelReason === ctx.cancelReason);
    if (candidates.length === 0) return reject('cancel_reason');
  }
  const [transition] = candidates as [OrderTransition];

  if (transition.fromCancelReasons) {
    const current = ctx.currentCancelReason;
    if (!current || !transition.fromCancelReasons.includes(current)) return reject('cancel_reason');
  }
  if (!transition.actors.includes(ctx.actor)) return reject('actor');
  if (transition.methods && !transition.methods.includes(ctx.shippingMethodKind)) {
    return reject('shipping_method');
  }
  if (
    transition.trackingNumberRequiredFor?.includes(ctx.shippingMethodKind) &&
    !filled(ctx.trackingNumber)
  ) {
    return reject('tracking_number_required');
  }
  if (transition.noteRequired && !filled(ctx.note)) return reject('note_required');

  return { allowed: true, transition };
}

/** `true` si la transición está permitida con ese contexto. */
export function canTransition(
  from: OrderStatus,
  to: OrderStatus,
  ctx: OrderTransitionContext,
): boolean {
  return checkOrderTransition(from, to, ctx).allowed;
}

/** Acciones del admin sobre un pedido (tabla "Acciones por estado"). */
export const AdminOrderAction = z.enum([
  'start_preparing',
  'mark_shipped',
  'mark_ready_for_pickup',
  'mark_delivered',
  'cancel',
  'register_refund',
]);
export type AdminOrderAction = z.infer<typeof AdminOrderAction>;

/** Estado al que lleva cada acción que es una transición (las otras tienen su propio endpoint). */
export const adminActionTarget = {
  start_preparing: 'preparing',
  mark_shipped: 'shipped',
  mark_ready_for_pickup: 'ready_for_pickup',
  mark_delivered: 'delivered',
} as const satisfies Partial<Record<AdminOrderAction, OrderStatus>>;

/** Los estados a los que el admin puede llevar un pedido con `POST admin/orders/:code/transition`. */
export const AdminTransitionTarget = z.enum([
  'preparing',
  'shipped',
  'ready_for_pickup',
  'delivered',
]);
export type AdminTransitionTarget = z.infer<typeof AdminTransitionTarget>;

export interface OrderSnapshot {
  status: OrderStatus;
  shippingMethodKind: ShippingMethodKind;
  paymentStatus: PaymentStatus;
}

/** "Reembolso pendiente": pedido cancelado con el pago aprobado (no es un estado, R-ORDER-16). */
export function isRefundPending(order: Pick<OrderSnapshot, 'status' | 'paymentStatus'>): boolean {
  return order.status === 'cancelled' && order.paymentStatus === 'approved';
}

/** Lo que el panel ofrece hacer con un pedido, en el orden de la tabla de la máquina. */
export function nextActions(order: OrderSnapshot): AdminOrderAction[] {
  const actions: AdminOrderAction[] = [];
  for (const [action, target] of Object.entries(adminActionTarget) as [
    AdminOrderAction,
    OrderStatus,
  ][]) {
    const transition = orderTransitions.find((t) => t.from === order.status && t.to === target);
    if (!transition || !transition.actors.includes('admin')) continue;
    if (transition.methods && !transition.methods.includes(order.shippingMethodKind)) continue;
    actions.push(action);
  }
  const cancel = orderTransitions.find(
    (t) => t.from === order.status && t.to === 'cancelled' && t.actors.includes('admin'),
  );
  if (cancel) actions.push('cancel');
  if (isRefundPending(order)) actions.push('register_refund');
  return actions;
}

/** El cliente puede reintentar el pago: pedido pendiente y sin vencer (R-ORDER-22). */
export function canRetryPayment(
  order: { status: OrderStatus; expiresAt: string },
  now: Date,
): boolean {
  return order.status === 'pending_payment' && new Date(order.expiresAt).getTime() > now.getTime();
}
