import { z } from 'zod';
import { PaymentStatus } from '../common/enums';
import { Cents, Email, Id, IsoDateTime } from '../common/primitives';

/**
 * El pago de un pedido como lo ve el panel (`payments_payments`, uno por pedido, R-PAY-03).
 * El webhook de Mercado Pago no está en el registro: su cuerpo es el de Mercado Pago y lo
 * define el módulo payments en el 07 (decisión del 03A).
 */
export const AdminPayment = z.object({
  status: PaymentStatus,
  provider: z.literal('mercadopago'),
  providerPaymentId: z.string().nullable(),
  /** Estado crudo de Mercado Pago, para diagnóstico. */
  providerStatus: z.string().nullable(),
  providerStatusDetail: z.string().nullable(),
  /** Lo que informó Mercado Pago (R-PAY-09 compara con el total). */
  amountCents: Cents.nullable(),
  currency: z.string().length(3).nullable(),
  approvedAt: IsoDateTime.nullable(),
  refundedAt: IsoDateTime.nullable(),
  /** Null si el reembolso lo informó Mercado Pago (P7). */
  refundedBy: z.object({ id: Id, email: Email }).nullable(),
  refundNote: z.string().nullable(),
  refundReference: z.string().nullable(),
});
export type AdminPayment = z.infer<typeof AdminPayment>;
