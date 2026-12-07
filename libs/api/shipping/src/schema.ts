import { cents, idColumn, shippingMethodKindEnum, timestamps } from '@estrella/api/db';
import { sql } from 'drizzle-orm';
import { boolean, check, integer, pgTable, text, unique, uuid } from 'drizzle-orm/pg-core';

/** Tablas del módulo shipping. Nombres, textos y costos reales: A VALIDAR (R-SHIP-06). */

export const shippingMethods = pgTable('shipping_methods', {
  id: idColumn(),
  /** Un método por tipo en la Fase 1. */
  kind: shippingMethodKindEnum('kind').notNull().unique(),
  name: text('name').notNull(),
  description: text('description'),
  active: boolean('active').notNull().default(false),
  position: integer('position').notNull().default(0),
  ...timestamps(),
});

export const shippingRates = pgTable(
  'shipping_rates',
  {
    id: idColumn(),
    methodId: uuid('method_id')
      .notNull()
      .references(() => shippingMethods.id),
    /** Provincia ISO 3166-2:AR. */
    zoneCode: text('zone_code').notNull(),
    costCents: cents('cost_cents').notNull(),
    active: boolean('active').notNull().default(true),
    ...timestamps(),
  },
  (t) => [
    check('shipping_rates_zone_check', sql`zone_code ~ '^AR-[A-HJ-NP-Z]$'`),
    check('shipping_rates_cost_check', sql`cost_cents >= 0`),
    unique('shipping_rates_method_zone_key').on(t.methodId, t.zoneCode),
  ],
);
