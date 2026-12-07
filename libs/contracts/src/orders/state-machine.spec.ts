import {
  ActorType,
  CancelReason,
  OrderStatus,
  PaymentStatus,
  ShippingMethodKind,
} from '../common/enums';
import {
  canRetryPayment,
  canTransition,
  checkOrderTransition,
  isRefundPending,
  nextActions,
  type OrderTransitionContext,
  orderTransitions,
  TERMINAL_ORDER_STATUSES,
} from './state-machine';

/**
 * Especificación independiente: transcribe la tabla de docs/domain/maquina-de-estados.md
 * sin usar los datos de `orderTransitions`.
 */
const LATE = ['expired', 'payment_rejected', 'abandoned'];

function specAllows(from: OrderStatus, to: OrderStatus, c: OrderTransitionContext): boolean {
  const tracking = (c.trackingNumber ?? '').trim() !== '';
  const note = (c.note ?? '').trim() !== '';
  switch (`${from}>${to}`) {
    case 'pending_payment>paid': // O2
      return c.actor === 'system';
    case 'pending_payment>cancelled': // O3, O4, O5
      return (
        (c.actor === 'system' &&
          (c.cancelReason === 'expired' || c.cancelReason === 'payment_rejected')) ||
        (c.actor === 'customer' && c.cancelReason === 'abandoned')
      );
    case 'paid>preparing': // O6
      return c.actor === 'admin';
    case 'preparing>shipped': // O7
      return (
        c.actor === 'admin' &&
        c.shippingMethodKind !== 'pickup' &&
        (c.shippingMethodKind !== 'national_shipping' || tracking)
      );
    case 'preparing>ready_for_pickup': // O8
      return c.actor === 'admin' && c.shippingMethodKind === 'pickup';
    case 'shipped>delivered': // O9
    case 'ready_for_pickup>delivered': // O10
      return c.actor === 'admin';
    case 'paid>cancelled': // O11
    case 'preparing>cancelled':
    case 'ready_for_pickup>cancelled':
      return c.actor === 'admin' && c.cancelReason === 'admin' && note;
    case 'cancelled>paid': // O12
      return c.actor === 'system' && LATE.includes(c.currentCancelReason ?? '');
    case 'cancelled>cancelled': // O13
      return (
        c.actor === 'system' &&
        c.cancelReason === 'late_payment_no_stock' &&
        LATE.includes(c.currentCancelReason ?? '')
      );
    default:
      return false;
  }
}

const reasons = [null, ...CancelReason.options];

function* allContexts(): Generator<OrderTransitionContext> {
  for (const actor of ActorType.options)
    for (const shippingMethodKind of ShippingMethodKind.options)
      for (const cancelReason of reasons)
        for (const currentCancelReason of reasons)
          for (const trackingNumber of [null, '', 'AB123456789AR'])
            for (const note of [null, '  ', 'Sin stock real'])
              yield {
                actor,
                shippingMethodKind,
                cancelReason,
                currentCancelReason,
                trackingNumber,
                note,
              };
}

describe('máquina del pedido', () => {
  it('R-ORDER-02: la matriz completa desde → hacia coincide con maquina-de-estados.md', () => {
    let checked = 0;
    let allowed = 0;
    for (const from of OrderStatus.options) {
      for (const to of OrderStatus.options) {
        for (const ctx of allContexts()) {
          const expected = specAllows(from, to, ctx);
          const actual = canTransition(from, to, ctx);
          if (actual !== expected) {
            throw new Error(`${from} → ${to} con ${JSON.stringify(ctx)}: esperaba ${expected}`);
          }
          checked++;
          if (actual) allowed++;
        }
      }
    }
    expect(checked).toBe(7 * 7 * 3 * 3 * 6 * 6 * 3 * 3);
    expect(allowed).toBeGreaterThan(0);
  });

  it('R-ORDER-18: delivered no tiene salidas y de cancelled solo sale el sistema (O12 y O13)', () => {
    expect(TERMINAL_ORDER_STATUSES).toEqual(['delivered', 'cancelled']);
    expect(orderTransitions.filter((t) => t.from === 'delivered')).toEqual([]);
    const fromCancelled = orderTransitions.filter((t) => t.from === 'cancelled');
    expect(fromCancelled.map((t) => t.id)).toEqual(['O12', 'O13']);
    expect(fromCancelled.every((t) => t.actors.join() === 'system')).toBe(true);
  });

  it('no se cancela desde shipped ni desde delivered', () => {
    for (const from of ['shipped', 'delivered'] as const) {
      for (const actor of ActorType.options) {
        expect(
          canTransition(from, 'cancelled', {
            actor,
            shippingMethodKind: 'local_delivery',
            cancelReason: 'admin',
            note: 'x',
          }),
        ).toBe(false);
      }
    }
  });

  describe('motivo del rechazo y code', () => {
    const base = { actor: 'admin', shippingMethodKind: 'national_shipping' } as const;

    it('R-ORDER-21: correo sin número de seguimiento → TRACKING_NUMBER_REQUIRED', () => {
      expect(checkOrderTransition('preparing', 'shipped', base)).toEqual({
        allowed: false,
        rejection: 'tracking_number_required',
        errorCode: 'TRACKING_NUMBER_REQUIRED',
      });
      expect(
        checkOrderTransition('preparing', 'shipped', {
          ...base,
          shippingMethodKind: 'local_delivery',
        }).allowed,
      ).toBe(true);
    });

    it('R-ORDER-16: cancelar como admin sin nota → VALIDATION_FAILED', () => {
      expect(
        checkOrderTransition('paid', 'cancelled', { ...base, cancelReason: 'admin', note: ' ' }),
      ).toMatchObject({
        rejection: 'note_required',
        errorCode: 'VALIDATION_FAILED',
      });
    });

    it('R-ORDER-03: shipped con retiro y ready_for_pickup con envío → ORDER_INVALID_TRANSITION', () => {
      expect(
        checkOrderTransition('preparing', 'shipped', {
          ...base,
          shippingMethodKind: 'pickup',
          trackingNumber: 'x',
        }),
      ).toMatchObject({ rejection: 'shipping_method', errorCode: 'ORDER_INVALID_TRANSITION' });
      expect(checkOrderTransition('preparing', 'ready_for_pickup', base)).toMatchObject({
        rejection: 'shipping_method',
      });
    });

    it('actor equivocado, motivo equivocado o transición inexistente → ORDER_INVALID_TRANSITION', () => {
      expect(checkOrderTransition('pending_payment', 'paid', base)).toMatchObject({
        rejection: 'actor',
      });
      expect(
        checkOrderTransition('paid', 'cancelled', { ...base, cancelReason: 'expired' }),
      ).toMatchObject({
        rejection: 'cancel_reason',
      });
      expect(
        checkOrderTransition('cancelled', 'paid', {
          ...base,
          actor: 'system',
          currentCancelReason: 'admin',
        }),
      ).toMatchObject({ rejection: 'cancel_reason' });
      expect(checkOrderTransition('delivered', 'paid', base)).toMatchObject({
        rejection: 'not_in_machine',
        errorCode: 'ORDER_INVALID_TRANSITION',
      });
    });

    it('devuelve la transición cuando se permite (O12: pago tardío con stock)', () => {
      const result = checkOrderTransition('cancelled', 'paid', {
        actor: 'system',
        shippingMethodKind: 'pickup',
        currentCancelReason: 'abandoned',
      });
      expect(result.allowed && result.transition.id).toBe('O12');
    });
  });

  describe('nextActions (acciones del panel por estado)', () => {
    const cases: [OrderStatus, ShippingMethodKind, PaymentStatus, string[]][] = [
      ['pending_payment', 'pickup', 'pending', []],
      ['pending_payment', 'national_shipping', 'rejected', []],
      ['paid', 'pickup', 'approved', ['start_preparing', 'cancel']],
      ['preparing', 'pickup', 'approved', ['mark_ready_for_pickup', 'cancel']],
      ['preparing', 'local_delivery', 'approved', ['mark_shipped', 'cancel']],
      ['preparing', 'national_shipping', 'approved', ['mark_shipped', 'cancel']],
      ['shipped', 'national_shipping', 'approved', ['mark_delivered']],
      ['ready_for_pickup', 'pickup', 'approved', ['mark_delivered', 'cancel']],
      ['delivered', 'pickup', 'approved', []],
      ['cancelled', 'pickup', 'approved', ['register_refund']],
      ['cancelled', 'pickup', 'refunded', []],
      ['cancelled', 'local_delivery', 'pending', []],
    ];
    it.each(cases)(
      '%s con %s y pago %s → %j',
      (status, shippingMethodKind, paymentStatus, expected) => {
        expect(nextActions({ status, shippingMethodKind, paymentStatus })).toEqual(expected);
      },
    );
  });

  it('R-ORDER-16: reembolso pendiente = pedido cancelado con pago aprobado', () => {
    expect(isRefundPending({ status: 'cancelled', paymentStatus: 'approved' })).toBe(true);
    expect(isRefundPending({ status: 'cancelled', paymentStatus: 'refunded' })).toBe(false);
    expect(isRefundPending({ status: 'paid', paymentStatus: 'approved' })).toBe(false);
  });

  it('R-ORDER-22: se reintenta el pago solo con el pedido pendiente y sin vencer', () => {
    const now = new Date('2026-12-07T12:00:00Z');
    expect(
      canRetryPayment({ status: 'pending_payment', expiresAt: '2026-12-07T12:30:00Z' }, now),
    ).toBe(true);
    expect(
      canRetryPayment({ status: 'pending_payment', expiresAt: '2026-12-07T12:00:00Z' }, now),
    ).toBe(false);
    expect(canRetryPayment({ status: 'paid', expiresAt: '2026-12-07T12:30:00Z' }, now)).toBe(false);
  });
});
