import { ActorType, OrderStatus, PaymentStatus } from '../common/enums';
import {
  canPaymentTransition,
  findPaymentTransition,
  PAYMENT_INITIAL_STATUS,
  paymentStatuses,
  paymentStatusList,
} from './state-machine';

/** Especificación independiente: la tabla de transiciones del pago de maquina-de-estados.md. */
function specAllows(
  from: PaymentStatus,
  to: PaymentStatus,
  actor: ActorType,
  orderStatus: OrderStatus | undefined,
): boolean {
  const system = actor === 'system';
  switch (`${from}>${to}`) {
    case 'pending>in_process': // P2
    case 'rejected>in_process':
      return system;
    case 'pending>approved': // P3
    case 'in_process>approved':
    case 'rejected>approved':
      return system;
    case 'pending>rejected': // P4
    case 'in_process>rejected':
      return system;
    case 'pending>in_dispute': // P5
    case 'in_process>in_dispute':
      return system;
    case 'approved>in_dispute': // P6
      return system;
    case 'in_dispute>approved': // P7
    case 'in_dispute>refunded':
      return system;
    case 'approved>refunded': // P8
      return actor === 'admin' && orderStatus === 'cancelled';
    default:
      return false;
  }
}

describe('máquina del pago', () => {
  it('R-ORDER-01 y R-PAY-13: la matriz completa desde → hacia coincide con maquina-de-estados.md', () => {
    let checked = 0;
    for (const from of PaymentStatus.options)
      for (const to of PaymentStatus.options)
        for (const actor of ActorType.options)
          for (const orderStatus of [undefined, ...OrderStatus.options]) {
            const expected = specAllows(from, to, actor, orderStatus);
            if (canPaymentTransition(from, to, { actor, orderStatus }) !== expected) {
              throw new Error(
                `${from} → ${to} (${actor}, pedido ${orderStatus}): esperaba ${expected}`,
              );
            }
            checked++;
          }
    expect(checked).toBe(6 * 6 * 3 * 8);
  });

  it('R-PAY-04: pending es el único estado inicial y refunded es terminal', () => {
    expect(PAYMENT_INITIAL_STATUS).toBe('pending');
    expect(paymentStatusList.filter((s) => paymentStatuses[s].initial)).toEqual(['pending']);
    expect(paymentStatusList.filter((s) => paymentStatuses[s].terminal)).toEqual(['refunded']);
  });

  it('un webhook con el mismo estado no es una transición', () => {
    for (const status of paymentStatusList) {
      expect(findPaymentTransition(status, status, { actor: 'system' })).toBeUndefined();
    }
  });

  it('P8: el admin registra el reembolso solo con el pedido cancelado', () => {
    expect(
      findPaymentTransition('approved', 'refunded', { actor: 'admin', orderStatus: 'cancelled' })
        ?.id,
    ).toBe('P8');
    expect(
      canPaymentTransition('approved', 'refunded', { actor: 'admin', orderStatus: 'paid' }),
    ).toBe(false);
  });
});
