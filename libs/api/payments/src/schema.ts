import {
  cents,
  idColumn,
  paymentStatusEnum,
  timestamps,
  timestamptz,
  webhookEventStatusEnum,
} from '@estrella/api/db';
import { sql } from 'drizzle-orm';
import {
  char,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';

/** Tablas del módulo payments. `order_id` y `refunded_by_account_id` son FK entre módulos (migración a mano). */

export const paymentsPayments = pgTable(
  'payments_payments',
  {
    id: idColumn(),
    /** Un pago por pedido (R-PAY-03). */
    orderId: uuid('order_id').notNull().unique(),
    provider: text('provider').notNull().default('mercadopago'),
    preferenceId: text('preference_id').unique(),
    providerPaymentId: text('provider_payment_id'),
    status: paymentStatusEnum('status').notNull().default('pending'),
    providerStatus: text('provider_status'),
    providerStatusDetail: text('provider_status_detail'),
    amountCents: cents('amount_cents'),
    currency: char('currency', { length: 3 }),
    approvedAt: timestamptz('approved_at'),
    refundedAt: timestamptz('refunded_at'),
    refundedByAccountId: uuid('refunded_by_account_id'),
    refundNote: text('refund_note'),
    refundReference: text('refund_reference'),
    ...timestamps(),
  },
  (t) => [
    check('payments_payments_amount_check', sql`amount_cents >= 0`),
    check(
      'payments_payments_refunded_check',
      sql`(status = 'refunded') = (refunded_at IS NOT NULL)`,
    ),
    index('payments_payments_status_idx').on(t.status),
    index('payments_payments_provider_payment_idx').on(t.providerPaymentId),
  ],
);

export const paymentsWebhookEvents = pgTable(
  'payments_webhook_events',
  {
    id: idColumn(),
    provider: text('provider').notNull(),
    /** Clave de deduplicación (R-PAY-07). A verificar en el 07. */
    eventKey: text('event_key').notNull(),
    topic: text('topic').notNull(),
    resourceId: text('resource_id').notNull(),
    /** Solo para diagnóstico: nunca se le cree (R-PAY-06). */
    payload: jsonb('payload').notNull(),
    status: webhookEventStatusEnum('status').notNull().default('received'),
    attempts: integer('attempts').notNull().default(0),
    lastError: text('last_error'),
    receivedAt: timestamptz('received_at').notNull().defaultNow(),
    processedAt: timestamptz('processed_at'),
  },
  (t) => [
    unique('payments_webhook_events_provider_event_key').on(t.provider, t.eventKey),
    index('payments_webhook_events_failed_idx')
      .on(t.receivedAt)
      .where(sql`status = 'failed'`),
  ],
);
