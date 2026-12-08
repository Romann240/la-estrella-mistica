import { actorTypeEnum, idColumn, inet, timestamptz } from '@estrella/api/db';
import { index, jsonb, pgTable, text, uuid } from 'drizzle-orm/pg-core';

/**
 * Auditoría transversal (R-AUDIT-01). Solo de inserción. `actor_account_id` →
 * `identity_accounts` está en la migración a mano.
 */
export const auditEvents = pgTable(
  'audit_events',
  {
    id: idColumn(),
    actorType: actorTypeEnum('actor_type').notNull(),
    actorAccountId: uuid('actor_account_id'),
    /** `product`, `variant`, `category`, `setting`, `shipping_rate`, `therapy`, `admin`, `payment`… */
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id').notNull(),
    /** `created`, `updated`, `deactivated`, `refund_registered`, `totp_reset`… */
    action: text('action').notNull(),
    /** Antes y después de los campos que cambiaron. */
    changes: jsonb('changes'),
    ip: inet('ip'),
    createdAt: timestamptz('created_at').notNull().defaultNow(),
  },
  (t) => [
    index('audit_events_entity_idx').on(t.entityType, t.entityId, t.createdAt.desc()),
    index('audit_events_actor_idx').on(t.actorAccountId, t.createdAt.desc()),
  ],
);
