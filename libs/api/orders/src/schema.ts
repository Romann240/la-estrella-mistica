import {
  actorTypeEnum,
  bytea,
  cancelReasonEnum,
  cents,
  idColumn,
  orderStatusEnum,
  shippingMethodKindEnum,
  timestamps,
  timestamptz,
  withdrawalRequestStatusEnum,
} from '@estrella/api/db';
import { sql } from 'drizzle-orm';
import {
  char,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';

/**
 * Tablas del módulo orders. Las FK hacia clientes, métodos de entrega, variantes, productos
 * y cuentas son entre módulos: están en la migración a mano.
 */

/** Copia de la dirección en el pedido (mismas claves que `customers_addresses`, R-ORDER-07). */
export interface ShippingAddressSnapshot {
  recipientName: string;
  street: string;
  streetNumber: string;
  unit: string | null;
  city: string;
  provinceCode: string;
  postalCode: string;
  notes: string | null;
}

export const ordersOrders = pgTable(
  'orders_orders',
  {
    /** Es el `external_reference` de Mercado Pago. */
    id: idColumn(),
    code: text('code').notNull().unique(),
    trackingToken: text('tracking_token').notNull().unique(),
    customerId: uuid('customer_id').notNull(),
    status: orderStatusEnum('status').notNull().default('pending_payment'),
    cancelReason: cancelReasonEnum('cancel_reason'),
    customerName: text('customer_name').notNull(),
    customerEmail: text('customer_email').notNull(),
    customerPhone: text('customer_phone').notNull(),
    shippingMethodId: uuid('shipping_method_id').notNull(),
    shippingMethodKind: shippingMethodKindEnum('shipping_method_kind').notNull(),
    shippingMethodName: text('shipping_method_name').notNull(),
    shippingAddress: jsonb('shipping_address').$type<ShippingAddressSnapshot>(),
    subtotalCents: cents('subtotal_cents').notNull(),
    shippingCents: cents('shipping_cents').notNull(),
    totalCents: cents('total_cents').notNull(),
    currency: char('currency', { length: 3 }).notNull().default('ARS'),
    trackingNumber: text('tracking_number'),
    expiresAt: timestamptz('expires_at').notNull(),
    paidAt: timestamptz('paid_at'),
    shippedAt: timestamptz('shipped_at'),
    deliveredAt: timestamptz('delivered_at'),
    cancelledAt: timestamptz('cancelled_at'),
    ...timestamps(),
  },
  (t) => [
    // R-ORDER-11
    check('orders_orders_code_check', sql`code ~ '^EM-[0-9A-HJKMNP-TV-Z]{6}$'`),
    check('orders_orders_tracking_token_check', sql`tracking_token ~ '^[A-Za-z0-9_-]{22}$'`),
    // R-ORDER-20
    check(
      'orders_orders_cancel_reason_check',
      sql`(status = 'cancelled') = (cancel_reason IS NOT NULL)`,
    ),
    // R-ORDER-03
    check(
      'orders_orders_shipped_method_check',
      sql`status <> 'shipped' OR shipping_method_kind <> 'pickup'`,
    ),
    check(
      'orders_orders_ready_for_pickup_method_check',
      sql`status <> 'ready_for_pickup' OR shipping_method_kind = 'pickup'`,
    ),
    check(
      'orders_orders_shipping_address_check',
      sql`(shipping_method_kind = 'pickup') = (shipping_address IS NULL)`,
    ),
    // R-ORDER-21
    check(
      'orders_orders_tracking_number_check',
      sql`status NOT IN ('shipped', 'delivered') OR shipping_method_kind <> 'national_shipping' OR tracking_number IS NOT NULL`,
    ),
    // R-ORDER-06 y D3
    check(
      'orders_orders_amounts_check',
      sql`subtotal_cents >= 0 AND shipping_cents >= 0 AND total_cents >= 0`,
    ),
    check('orders_orders_total_check', sql`total_cents = subtotal_cents + shipping_cents`),
    check('orders_orders_currency_check', sql`currency = 'ARS'`),
    index('orders_orders_customer_created_idx').on(t.customerId, t.createdAt.desc()),
    index('orders_orders_status_created_idx').on(t.status, t.createdAt.desc()),
    index('orders_orders_pending_expires_idx')
      .on(t.expiresAt)
      .where(sql`status = 'pending_payment'`),
    index('orders_orders_customer_email_idx').on(sql`lower(customer_email)`),
  ],
);

export const ordersItems = pgTable(
  'orders_items',
  {
    id: idColumn(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => ordersOrders.id, { onDelete: 'cascade' }),
    variantId: uuid('variant_id').notNull(),
    productId: uuid('product_id').notNull(),
    productName: text('product_name').notNull(),
    /** "Lavanda · 50 g"; vacío si el producto no tiene ejes. */
    variantLabel: text('variant_label').notNull(),
    sku: text('sku').notNull(),
    unitPriceCents: cents('unit_price_cents').notNull(),
    quantity: integer('quantity').notNull(),
    lineTotalCents: cents('line_total_cents').notNull(),
  },
  (t) => [
    check('orders_items_unit_price_check', sql`unit_price_cents >= 0`),
    check('orders_items_quantity_check', sql`quantity > 0`),
    check('orders_items_line_total_check', sql`line_total_cents = unit_price_cents * quantity`),
    unique('orders_items_order_variant_key').on(t.orderId, t.variantId),
  ],
);

export const ordersStatusHistory = pgTable(
  'orders_status_history',
  {
    id: idColumn(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => ordersOrders.id, { onDelete: 'cascade' }),
    fromStatus: orderStatusEnum('from_status'),
    toStatus: orderStatusEnum('to_status').notNull(),
    cancelReason: cancelReasonEnum('cancel_reason'),
    actorType: actorTypeEnum('actor_type').notNull(),
    actorAccountId: uuid('actor_account_id'),
    note: text('note'),
    createdAt: timestamptz('created_at').notNull().defaultNow(),
  },
  (t) => [index('orders_status_history_order_created_idx').on(t.orderId, t.createdAt)],
);

export const ordersIdempotencyKeys = pgTable(
  'orders_idempotency_keys',
  {
    customerId: uuid('customer_id').notNull(),
    key: text('key').notNull(),
    /** SHA-256 del cuerpo canonicalizado (R-ORDER-08). */
    requestHash: bytea('request_hash').notNull(),
    /** Null mientras se procesa. */
    responseStatus: integer('response_status'),
    responseBody: jsonb('response_body'),
    orderId: uuid('order_id').references(() => ordersOrders.id),
    createdAt: timestamptz('created_at').notNull().defaultNow(),
    expiresAt: timestamptz('expires_at').notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.customerId, t.key] }),
    check('orders_idempotency_keys_key_check', sql`length(key) BETWEEN 8 AND 255`),
    index('orders_idempotency_keys_expires_idx').on(t.expiresAt),
  ],
);

export const ordersWithdrawalRequests = pgTable(
  'orders_withdrawal_requests',
  {
    id: idColumn(),
    orderId: uuid('order_id').references(() => ordersOrders.id),
    /** Lo que escribió la persona. */
    orderCode: text('order_code').notNull(),
    fullName: text('full_name').notNull(),
    email: text('email').notNull(),
    phone: text('phone'),
    message: text('message'),
    status: withdrawalRequestStatusEnum('status').notNull().default('received'),
    resolvedAt: timestamptz('resolved_at'),
    resolvedByAccountId: uuid('resolved_by_account_id'),
    ...timestamps(),
  },
  (t) => [index('orders_withdrawal_requests_status_created_idx').on(t.status, t.createdAt.desc())],
);
