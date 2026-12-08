import { databaseEnums } from '@estrella/contracts';
import { pgEnum } from 'drizzle-orm/pg-core';

/**
 * Enums de Postgres generados desde `libs/contracts` (fuente única, ADR 0004).
 * Este archivo está en el `schema` de drizzle.config.ts para que drizzle-kit los cree.
 */
function values<K extends keyof typeof databaseEnums>(name: K) {
  type Value = (typeof databaseEnums)[K]['options'][number];
  return databaseEnums[name].options as unknown as [Value, ...Value[]];
}

export const accountKindEnum = pgEnum('account_kind', values('account_kind'));
export const actorTypeEnum = pgEnum('actor_type', values('actor_type'));
export const oneTimeCodePurposeEnum = pgEnum(
  'one_time_code_purpose',
  values('one_time_code_purpose'),
);
export const authAttemptScopeEnum = pgEnum('auth_attempt_scope', values('auth_attempt_scope'));
export const movementReasonEnum = pgEnum('movement_reason', values('movement_reason'));
export const reservationStatusEnum = pgEnum('reservation_status', values('reservation_status'));
export const orderStatusEnum = pgEnum('order_status', values('order_status'));
export const cancelReasonEnum = pgEnum('cancel_reason', values('cancel_reason'));
export const paymentStatusEnum = pgEnum('payment_status', values('payment_status'));
export const webhookEventStatusEnum = pgEnum(
  'webhook_event_status',
  values('webhook_event_status'),
);
export const shippingMethodKindEnum = pgEnum(
  'shipping_method_kind',
  values('shipping_method_kind'),
);
export const therapyModalityEnum = pgEnum('therapy_modality', values('therapy_modality'));
export const withdrawalRequestStatusEnum = pgEnum(
  'withdrawal_request_status',
  values('withdrawal_request_status'),
);
