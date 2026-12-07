import { idColumn, timestamps, timestamptz } from '@estrella/api/db';
import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  pgTable,
  primaryKey,
  text,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

/**
 * Tablas del módulo customers. `account_id` → `identity_accounts` y `product_id` →
 * `catalog_products` son FK entre módulos: están en la migración a mano.
 */

export const customersCustomers = pgTable('customers_customers', {
  /** Mismo id que la cuenta de identity. */
  accountId: uuid('account_id').primaryKey(),
  fullName: text('full_name').notNull(),
  phone: text('phone').notNull(),
  /** Baja de la cuenta (R-CUST-04). */
  anonymizedAt: timestamptz('anonymized_at'),
  ...timestamps(),
});

export const customersAddresses = pgTable(
  'customers_addresses',
  {
    id: idColumn(),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => customersCustomers.accountId, { onDelete: 'cascade' }),
    recipientName: text('recipient_name').notNull(),
    street: text('street').notNull(),
    streetNumber: text('street_number').notNull(),
    unit: text('unit'),
    city: text('city').notNull(),
    provinceCode: text('province_code').notNull(),
    postalCode: text('postal_code').notNull(),
    notes: text('notes'),
    isDefault: boolean('is_default').notNull().default(false),
    ...timestamps(),
  },
  (t) => [
    // Las 24 provincias ISO 3166-2:AR (no existen AR-I ni AR-O).
    check('customers_addresses_province_check', sql`province_code ~ '^AR-[A-HJ-NP-Z]$'`),
    uniqueIndex('customers_addresses_default_key')
      .on(t.customerId)
      .where(sql`is_default`),
    index('customers_addresses_customer_idx').on(t.customerId),
  ],
);

export const customersFavorites = pgTable(
  'customers_favorites',
  {
    customerId: uuid('customer_id')
      .notNull()
      .references(() => customersCustomers.accountId, { onDelete: 'cascade' }),
    productId: uuid('product_id').notNull(),
    createdAt: timestamptz('created_at').notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.customerId, t.productId] })],
);
