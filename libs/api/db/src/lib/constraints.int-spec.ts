import type { Pool } from 'pg';
import { createTestDatabase, expectPgError, type TestDatabase } from '../../testing';

/** Datos mínimos de ejemplo con ids fijos, para probar cada restricción sobre filas válidas. */
const ID = {
  admin: '0193a1b2-0000-7000-8000-00000000a001',
  customer: '0193a1b2-0000-7000-8000-00000000c001',
  category: '0193a1b2-0000-7000-8000-00000000ca01',
  product: '0193a1b2-0000-7000-8000-00000000b001',
  variant: '0193a1b2-0000-7000-8000-00000000d001',
  pickup: '0193a1b2-0000-7000-8000-00000000e001',
  national: '0193a1b2-0000-7000-8000-00000000e002',
  order: '0193a1b2-0000-7000-8000-00000000f001',
  media: '0193a1b2-0000-7000-8000-000000001001',
  therapy: '0193a1b2-0000-7000-8000-000000002001',
};

async function insertBase(pool: Pool): Promise<void> {
  await pool.query(`
    INSERT INTO identity_accounts (id, kind, email, email_verified_at) VALUES ('${ID.admin}', 'admin', 'admin.ejemplo@example.com', now());
    INSERT INTO identity_accounts (id, kind, email, password_hash) VALUES ('${ID.customer}', 'customer', 'cliente.ejemplo@example.com', 'hash-ejemplo');
    INSERT INTO identity_one_time_codes (account_id, purpose, code_hash, expires_at) VALUES ('${ID.customer}', 'email_verification', 'hash', now() + interval '15 minutes');
    INSERT INTO customers_customers (account_id, full_name, phone) VALUES ('${ID.customer}', 'Persona Ejemplo', '+54 11 0000-0000');
    INSERT INTO customers_addresses (customer_id, recipient_name, street, street_number, city, province_code, postal_code, is_default)
      VALUES ('${ID.customer}', 'Persona Ejemplo', 'Calle Ejemplo', '123', 'Ciudad Ejemplo', 'AR-B', '1900', true);
    INSERT INTO media_assets (id, storage_key, content_type, byte_size, width, height, uploaded_by_account_id)
      VALUES ('${ID.media}', 'ejemplo/imagen.jpg', 'image/jpeg', 100, 10, 10, '${ID.admin}');
    INSERT INTO catalog_categories (id, slug, name) VALUES ('${ID.category}', 'velas-ejemplo', 'Velas ejemplo');
    INSERT INTO catalog_products (id, slug, name, category_id, description, attribute_axes)
      VALUES ('${ID.product}', 'vela-ejemplo', 'Vela ejemplo', '${ID.category}', 'Ejemplo', '["Aroma"]');
    INSERT INTO catalog_variants (id, product_id, sku, attributes, price_cents)
      VALUES ('${ID.variant}', '${ID.product}', 'EJEMPLO-1', '{"Aroma":"Lavanda"}', 100000);
    INSERT INTO inventory_stock (variant_id, on_hand, reserved) VALUES ('${ID.variant}', 5, 1);
    INSERT INTO shipping_methods (id, kind, name) VALUES ('${ID.pickup}', 'pickup', 'Retiro ejemplo'), ('${ID.national}', 'national_shipping', 'Correo ejemplo');
    INSERT INTO shipping_rates (method_id, zone_code, cost_cents) VALUES ('${ID.national}', 'AR-B', 1000);
    INSERT INTO orders_orders (id, code, tracking_token, customer_id, customer_name, customer_email, customer_phone,
        shipping_method_id, shipping_method_kind, shipping_method_name, subtotal_cents, shipping_cents, total_cents, expires_at)
      VALUES ('${ID.order}', 'EM-7K2Q9D', 'EjemploTokenDeSeguimi0', '${ID.customer}', 'Persona Ejemplo', 'cliente.ejemplo@example.com',
        '+54 11 0000-0000', '${ID.pickup}', 'pickup', 'Retiro ejemplo', 100000, 0, 100000, now() + interval '30 minutes');
    INSERT INTO orders_items (order_id, variant_id, product_id, product_name, variant_label, sku, unit_price_cents, quantity, line_total_cents)
      VALUES ('${ID.order}', '${ID.variant}', '${ID.product}', 'Vela ejemplo', 'Lavanda', 'EJEMPLO-1', 100000, 1, 100000);
    INSERT INTO orders_idempotency_keys (customer_id, key, request_hash, order_id, expires_at)
      VALUES ('${ID.customer}', 'clave-de-ejemplo', '\\x00', '${ID.order}', now() + interval '24 hours');
    INSERT INTO inventory_reservations (order_id, variant_id, quantity, expires_at) VALUES ('${ID.order}', '${ID.variant}', 1, now() + interval '30 minutes');
    INSERT INTO payments_payments (order_id) VALUES ('${ID.order}');
    INSERT INTO therapies_therapies (id, slug, name, summary, description, modalities)
      VALUES ('${ID.therapy}', 'terapia-ejemplo', 'Terapia ejemplo', 'Ejemplo', 'Ejemplo', '{in_person}');
  `);
}

const movement = (columns: string, values: string) =>
  `INSERT INTO inventory_movements (variant_id, ${columns}) VALUES ('${ID.variant}', ${values})`;
const pickupToNational = `shipping_method_id = '${ID.national}', shipping_method_kind = 'national_shipping', shipping_address = '{}'`;

/**
 * Un caso por cada CHECK de la base: la sentencia viola solo esa restricción.
 * El test de cobertura de abajo exige que esta lista tenga todos los CHECK que existen.
 */
const checkCases: Record<string, string> = {
  // catalog
  catalog_products_attribute_axes_check: `UPDATE catalog_products SET attribute_axes = '{}' WHERE id = '${ID.product}'`,
  catalog_products_featured_rank_check: `UPDATE catalog_products SET featured_rank = 0 WHERE id = '${ID.product}'`,
  catalog_variants_attributes_check: `UPDATE catalog_variants SET attributes = '[]' WHERE id = '${ID.variant}'`,
  catalog_variants_price_check: `UPDATE catalog_variants SET price_cents = -1 WHERE id = '${ID.variant}'`,
  // customers
  customers_addresses_province_check: `UPDATE customers_addresses SET province_code = 'AR-I'`,
  // identity
  identity_accounts_admin_no_password_check: `UPDATE identity_accounts SET password_hash = 'x' WHERE id = '${ID.admin}'`,
  identity_accounts_customer_no_totp_check: `UPDATE identity_accounts SET totp_enabled_at = now() WHERE id = '${ID.customer}'`,
  identity_accounts_customer_password_check: `UPDATE identity_accounts SET password_hash = NULL WHERE id = '${ID.customer}'`,
  identity_one_time_codes_attempts_check: `UPDATE identity_one_time_codes SET attempts = 6`,
  // inventory
  inventory_stock_quantities_check: `UPDATE inventory_stock SET reserved = 6 WHERE variant_id = '${ID.variant}'`,
  inventory_stock_version_check: `UPDATE inventory_stock SET version = -1 WHERE variant_id = '${ID.variant}'`,
  inventory_movements_quantities_check: movement(
    'reason, quantity_before, quantity_after, delta, actor_type, actor_account_id',
    `'adjustment', 1, 3, 1, 'admin', '${ID.admin}'`,
  ),
  inventory_movements_actor_check: movement(
    'reason, quantity_before, quantity_after, delta, actor_type, actor_account_id',
    `'adjustment', 1, 2, 1, 'system', '${ID.admin}'`,
  ),
  inventory_movements_order_check: movement(
    'reason, quantity_before, quantity_after, delta, actor_type',
    `'sale', 2, 1, -1, 'system'`,
  ),
  inventory_reservations_quantity_check: `UPDATE inventory_reservations SET quantity = 0`,
  inventory_reservations_converted_check: `UPDATE inventory_reservations SET status = 'converted'`,
  inventory_reservations_released_check: `UPDATE inventory_reservations SET status = 'released'`,
  // media
  media_assets_content_type_check: `UPDATE media_assets SET content_type = 'image/gif'`,
  media_assets_byte_size_check: `UPDATE media_assets SET byte_size = 0`,
  media_assets_dimensions_check: `UPDATE media_assets SET width = 0`,
  // orders
  orders_orders_code_check: `UPDATE orders_orders SET code = 'EM-IIIIII'`,
  orders_orders_tracking_token_check: `UPDATE orders_orders SET tracking_token = 'corto'`,
  orders_orders_cancel_reason_check: `UPDATE orders_orders SET cancel_reason = 'expired'`,
  orders_orders_shipped_method_check: `UPDATE orders_orders SET status = 'shipped'`,
  orders_orders_ready_for_pickup_method_check: `UPDATE orders_orders SET ${pickupToNational}, tracking_number = 'X', status = 'ready_for_pickup'`,
  orders_orders_shipping_address_check: `UPDATE orders_orders SET shipping_address = '{}'`,
  orders_orders_tracking_number_check: `UPDATE orders_orders SET ${pickupToNational}, status = 'shipped'`,
  orders_orders_amounts_check: `UPDATE orders_orders SET subtotal_cents = -1, shipping_cents = 1, total_cents = 0`,
  orders_orders_total_check: `UPDATE orders_orders SET total_cents = 5`,
  orders_orders_currency_check: `UPDATE orders_orders SET currency = 'USD'`,
  orders_items_unit_price_check: `UPDATE orders_items SET unit_price_cents = -1, line_total_cents = -1`,
  orders_items_quantity_check: `UPDATE orders_items SET quantity = 0, line_total_cents = 0`,
  orders_items_line_total_check: `UPDATE orders_items SET line_total_cents = 5`,
  orders_idempotency_keys_key_check: `UPDATE orders_idempotency_keys SET key = 'corta'`,
  // payments
  payments_payments_amount_check: `UPDATE payments_payments SET amount_cents = -1`,
  payments_payments_refunded_check: `UPDATE payments_payments SET status = 'refunded'`,
  // shipping
  shipping_rates_zone_check: `UPDATE shipping_rates SET zone_code = 'AR-O'`,
  shipping_rates_cost_check: `UPDATE shipping_rates SET cost_cents = -1`,
  // therapies
  therapies_therapies_duration_check: `UPDATE therapies_therapies SET duration_minutes = 0`,
  therapies_therapies_modalities_check: `UPDATE therapies_therapies SET modalities = '{}'`,
  therapies_therapies_reference_price_check: `UPDATE therapies_therapies SET reference_price_cents = -1`,
};

describe('restricciones e índices', () => {
  let t: TestDatabase;

  beforeAll(async () => {
    t = await createTestDatabase();
    await insertBase(t.pool);
  });
  afterAll(async () => {
    await t.drop();
  });

  /** Corre la sentencia en una transacción que se descarta, así cada caso parte de la base intacta. */
  async function inRollback(sql: string): Promise<void> {
    const client = await t.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(sql);
    } finally {
      await client.query('ROLLBACK');
      client.release();
    }
  }

  it('hay un caso por cada CHECK de la base', async () => {
    const result = await t.pool.query<{ conname: string }>(
      `SELECT conname FROM pg_constraint c JOIN pg_namespace n ON n.oid = c.connamespace
        WHERE n.nspname = 'public' AND c.contype = 'c' ORDER BY conname`,
    );
    expect(result.rows.map((row) => row.conname)).toEqual(Object.keys(checkCases).sort());
  });

  it.each(Object.entries(checkCases))('%s rechaza el valor inválido', async (constraint, sql) => {
    await expectPgError(inRollback(sql), { code: '23514', constraint });
  });

  it('R-STOCK-03: on_hand negativo también falla', async () => {
    await expectPgError(inRollback(`UPDATE inventory_stock SET on_hand = -1, reserved = 0`), {
      code: '23514',
      constraint: 'inventory_stock_quantities_check',
    });
  });

  it('R-CAT-02: la combinación de atributos es única por producto (sin importar el orden de las claves)', async () => {
    await t.pool.query(
      `UPDATE catalog_products SET attribute_axes = '["Aroma","Tamaño"]' WHERE id = '${ID.product}'`,
    );
    await t.pool.query(
      `INSERT INTO catalog_variants (product_id, sku, attributes, price_cents) VALUES ('${ID.product}', 'EJEMPLO-2', '{"Aroma":"Rosa","Tamaño":"50 g"}', 1)`,
    );
    await expectPgError(
      t.pool.query(
        `INSERT INTO catalog_variants (product_id, sku, attributes, price_cents) VALUES ('${ID.product}', 'EJEMPLO-3', '{"Tamaño":"50 g","Aroma":"Rosa"}', 1)`,
      ),
      { code: '23505', constraint: 'catalog_variants_product_attributes_key' },
    );
    await expectPgError(
      t.pool.query(
        `INSERT INTO catalog_variants (product_id, sku, attributes, price_cents) VALUES ('${ID.product}', 'EJEMPLO-1', '{"Aroma":"Otra"}', 1)`,
      ),
      { code: '23505', constraint: 'catalog_variants_sku_unique' },
    );
  });

  it('R-STOCK-12: como mucho una reserva activa por pedido y variante', async () => {
    const insert = `INSERT INTO inventory_reservations (order_id, variant_id, quantity, expires_at) VALUES ('${ID.order}', '${ID.variant}', 1, now())`;
    await expectPgError(inRollback(insert), {
      code: '23505',
      constraint: 'inventory_reservations_active_key',
    });
    // Con la anterior liberada, se puede reservar de nuevo.
    await inRollback(
      `UPDATE inventory_reservations SET status = 'released', released_at = now(); ${insert}`,
    );
  });

  it('R-CAT-06: el orden de los destacados no se repite', async () => {
    await expectPgError(
      inRollback(`
        UPDATE catalog_products SET featured_rank = 1 WHERE id = '${ID.product}';
        INSERT INTO catalog_products (slug, name, category_id, description, featured_rank)
          VALUES ('otro-ejemplo', 'Otro ejemplo', '${ID.category}', 'Ejemplo', 1)`),
      { code: '23505', constraint: 'catalog_products_featured_rank_key' },
    );
  });

  it('R-AUTH-09: el email es único por tipo de cuenta, sin distinguir mayúsculas', async () => {
    await expectPgError(
      inRollback(
        `INSERT INTO identity_accounts (kind, email, password_hash) VALUES ('customer', 'CLIENTE.Ejemplo@example.com', 'x')`,
      ),
      { code: '23505', constraint: 'identity_accounts_kind_email_key' },
    );
    // El mismo email como admin sí se puede.
    await inRollback(
      `INSERT INTO identity_accounts (kind, email) VALUES ('admin', 'cliente.ejemplo@example.com')`,
    );
  });

  it('R-AUTH-02: un solo código vigente por cuenta y propósito', async () => {
    await expectPgError(
      inRollback(
        `INSERT INTO identity_one_time_codes (account_id, purpose, code_hash, expires_at) VALUES ('${ID.customer}', 'email_verification', 'otro', now())`,
      ),
      { code: '23505', constraint: 'identity_one_time_codes_current_key' },
    );
  });

  it('ADR 0002: las FK entre módulos protegen la integridad', async () => {
    await expectPgError(
      inRollback(
        `INSERT INTO inventory_stock (variant_id) VALUES ('0193a1b2-0000-7000-8000-0000000fffff')`,
      ),
      { code: '23503', constraint: 'inventory_stock_variant_id_fkey' },
    );
    await expectPgError(inRollback(`DELETE FROM catalog_variants WHERE id = '${ID.variant}'`), {
      code: '23503',
    });
  });

  it('R-STOCK-04: la vista calcula el disponible', async () => {
    const result = await t.pool.query<{ available: number }>(
      `SELECT available FROM inventory_availability_v WHERE variant_id = '${ID.variant}'`,
    );
    expect(result.rows[0]?.available).toBe(4);
  });

  it('D2: el id por defecto es un uuid v7', async () => {
    const result = await t.pool.query<{ version: number }>(
      `SELECT uuid_extract_version(id) AS version FROM catalog_categories LIMIT 1`,
    );
    expect(result.rows[0]?.version).toBe(7);
  });
});
