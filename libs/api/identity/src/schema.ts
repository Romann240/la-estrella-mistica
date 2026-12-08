import {
  accountKindEnum,
  authAttemptScopeEnum,
  bytea,
  idColumn,
  inet,
  oneTimeCodePurposeEnum,
  timestamps,
  timestamptz,
} from '@estrella/api/db';
import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  pgTable,
  text,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

/**
 * Tablas del módulo identity (docs/domain/modelo-de-datos.md). Solo las usa este módulo:
 * los demás pasan por su API pública. Las FK hacia otros módulos están en la migración a mano.
 */

export const identityAccounts = pgTable(
  'identity_accounts',
  {
    id: idColumn(),
    kind: accountKindEnum('kind').notNull(),
    email: text('email').notNull(),
    emailVerifiedAt: timestamptz('email_verified_at'),
    passwordHash: text('password_hash'),
    totpSecretEnc: bytea('totp_secret_enc'),
    totpEnabledAt: timestamptz('totp_enabled_at'),
    disabledAt: timestamptz('disabled_at'),
    deletedAt: timestamptz('deleted_at'),
    ...timestamps(),
  },
  () => [
    // R-AUTH-09: email único por tipo de cuenta, sin distinguir mayúsculas.
    uniqueIndex('identity_accounts_kind_email_key')
      .on(sql`kind`, sql`lower(email)`)
      .where(sql`deleted_at IS NULL`),
    check(
      'identity_accounts_admin_no_password_check',
      sql`kind = 'customer' OR password_hash IS NULL`,
    ),
    check(
      'identity_accounts_customer_no_totp_check',
      sql`kind = 'admin' OR (totp_secret_enc IS NULL AND totp_enabled_at IS NULL)`,
    ),
    check(
      'identity_accounts_customer_password_check',
      sql`kind = 'admin' OR password_hash IS NOT NULL OR deleted_at IS NOT NULL`,
    ),
  ],
);

export const identitySessions = pgTable(
  'identity_sessions',
  {
    id: idColumn(),
    accountId: uuid('account_id')
      .notNull()
      .references(() => identityAccounts.id, { onDelete: 'cascade' }),
    /** SHA-256 del id de sesión de la cookie (R-AUTH-07). */
    tokenHash: bytea('token_hash').notNull().unique(),
    kind: accountKindEnum('kind').notNull(),
    expiresAt: timestamptz('expires_at').notNull(),
    lastSeenAt: timestamptz('last_seen_at').notNull().defaultNow(),
    revokedAt: timestamptz('revoked_at'),
    ip: inet('ip'),
    userAgent: text('user_agent'),
    createdAt: timestamptz('created_at').notNull().defaultNow(),
  },
  (t) => [
    index('identity_sessions_account_idx').on(t.accountId),
    index('identity_sessions_expires_idx').on(t.expiresAt),
  ],
);

export const identityOneTimeCodes = pgTable(
  'identity_one_time_codes',
  {
    id: idColumn(),
    accountId: uuid('account_id')
      .notNull()
      .references(() => identityAccounts.id, { onDelete: 'cascade' }),
    purpose: oneTimeCodePurposeEnum('purpose').notNull(),
    codeHash: text('code_hash').notNull(),
    expiresAt: timestamptz('expires_at').notNull(),
    attempts: integer('attempts').notNull().default(0),
    consumedAt: timestamptz('consumed_at'),
    invalidatedAt: timestamptz('invalidated_at'),
    createdAt: timestamptz('created_at').notNull().defaultNow(),
  },
  (t) => [
    // R-AUTH-02: un solo código vigente por cuenta y propósito.
    uniqueIndex('identity_one_time_codes_current_key')
      .on(t.accountId, t.purpose)
      .where(sql`consumed_at IS NULL AND invalidated_at IS NULL`),
    check('identity_one_time_codes_attempts_check', sql`attempts BETWEEN 0 AND 5`),
  ],
);

export const identityRecoveryCodes = pgTable(
  'identity_recovery_codes',
  {
    id: idColumn(),
    accountId: uuid('account_id')
      .notNull()
      .references(() => identityAccounts.id, { onDelete: 'cascade' }),
    codeHash: text('code_hash').notNull(),
    usedAt: timestamptz('used_at'),
    createdAt: timestamptz('created_at').notNull().defaultNow(),
  },
  (t) => [
    index('identity_recovery_codes_unused_idx')
      .on(t.accountId)
      .where(sql`used_at IS NULL`),
  ],
);

export const identityAuthAttempts = pgTable(
  'identity_auth_attempts',
  {
    id: idColumn(),
    scope: authAttemptScopeEnum('scope').notNull(),
    /** Email en minúsculas, o token de seguimiento hasheado. */
    subject: text('subject').notNull(),
    ip: inet('ip'),
    succeeded: boolean('succeeded').notNull(),
    createdAt: timestamptz('created_at').notNull().defaultNow(),
  },
  (t) => [
    index('identity_auth_attempts_subject_idx').on(t.scope, t.subject, t.createdAt),
    index('identity_auth_attempts_ip_idx').on(t.scope, t.ip, t.createdAt),
  ],
);
