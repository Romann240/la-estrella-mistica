import { type ActorType, type OrderStatus, PaymentStatus } from '../common/enums';

/**
 * Máquina de estados del pago (docs/domain/maquina-de-estados.md). Es independiente de la del
 * pedido (R-ORDER-01). Los ids (`P1`…`P8`) son los de la tabla de transiciones.
 * El mapeo desde los estados de Mercado Pago se verifica en el 07 y vive en el módulo payments.
 */

export interface PaymentStatusInfo {
  readonly initial: boolean;
  readonly terminal: boolean;
}

/** Datos de cada estado del pago. `pending` es el inicial (P1, R-PAY-04). */
export const paymentStatuses: Readonly<Record<PaymentStatus, PaymentStatusInfo>> = {
  pending: { initial: true, terminal: false },
  in_process: { initial: false, terminal: false },
  approved: { initial: false, terminal: false },
  rejected: { initial: false, terminal: false },
  refunded: { initial: false, terminal: true },
  in_dispute: { initial: false, terminal: false },
};

export const PAYMENT_INITIAL_STATUS = 'pending' as const satisfies PaymentStatus;

export interface PaymentTransition {
  readonly id: `P${number}`;
  readonly from: readonly PaymentStatus[];
  readonly to: PaymentStatus;
  readonly actors: readonly ActorType[];
  /** Estado que tiene que tener el pedido (P8: reembolso pendiente). */
  readonly requiresOrderStatus?: OrderStatus;
}

export const paymentTransitions: readonly PaymentTransition[] = [
  { id: 'P2', from: ['pending', 'rejected'], to: 'in_process', actors: ['system'] },
  { id: 'P3', from: ['pending', 'in_process', 'rejected'], to: 'approved', actors: ['system'] },
  { id: 'P4', from: ['pending', 'in_process'], to: 'rejected', actors: ['system'] },
  { id: 'P5', from: ['pending', 'in_process'], to: 'in_dispute', actors: ['system'] },
  { id: 'P6', from: ['approved'], to: 'in_dispute', actors: ['system'] },
  { id: 'P7', from: ['in_dispute'], to: 'approved', actors: ['system'] },
  { id: 'P7', from: ['in_dispute'], to: 'refunded', actors: ['system'] },
  {
    id: 'P8',
    from: ['approved'],
    to: 'refunded',
    actors: ['admin'],
    requiresOrderStatus: 'cancelled',
  },
];

export interface PaymentTransitionContext {
  actor: ActorType;
  /** Estado actual del pedido; hace falta para P8. */
  orderStatus?: OrderStatus;
}

/** Busca la transición. Pasar al mismo estado no es una transición: un webhook repetido no tiene efecto. */
export function findPaymentTransition(
  from: PaymentStatus,
  to: PaymentStatus,
  ctx: PaymentTransitionContext,
): PaymentTransition | undefined {
  return paymentTransitions.find(
    (t) =>
      t.from.includes(from) &&
      t.to === to &&
      t.actors.includes(ctx.actor) &&
      (t.requiresOrderStatus === undefined || t.requiresOrderStatus === ctx.orderStatus),
  );
}

export function canPaymentTransition(
  from: PaymentStatus,
  to: PaymentStatus,
  ctx: PaymentTransitionContext,
): boolean {
  return findPaymentTransition(from, to, ctx) !== undefined;
}

/** Todos los estados del pago, en el orden del enum. */
export const paymentStatusList = PaymentStatus.options;
