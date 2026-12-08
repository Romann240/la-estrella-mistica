import { createTestDatabase, type TestDatabase } from '@estrella/api/db/testing';
import { createDatabase } from '@estrella/api/db';
import { OrdersAccountDeletionGuard } from './account-deletion.guard';

describe('R-CUST-04: pedidos en curso frenan la baja', () => {
  let t: TestDatabase;
  const customer = '0193a1b2-0000-7000-8000-00000000c001';
  const method = '0193a1b2-0000-7000-8000-00000000e001';

  beforeAll(async () => {
    t = await createTestDatabase();
    await t.pool.query(`
      INSERT INTO identity_accounts (id, kind, email, password_hash) VALUES ('${customer}', 'customer', 'cliente.ejemplo@example.com', 'x');
      INSERT INTO customers_customers (account_id, full_name, phone) VALUES ('${customer}', 'Persona Ejemplo', '+541143210000');
      INSERT INTO shipping_methods (id, kind, name) VALUES ('${method}', 'pickup', 'Retiro ejemplo');
    `);
  });
  afterAll(async () => {
    await t.drop();
  });

  const guard = () => new OrdersAccountDeletionGuard(createDatabase(t.pool));
  const insertOrder = (code: string, status: string, cancelReason: string | null) =>
    t.pool.query(
      `INSERT INTO orders_orders (code, tracking_token, customer_id, status, cancel_reason, customer_name, customer_email,
         customer_phone, shipping_method_id, shipping_method_kind, shipping_method_name, subtotal_cents, shipping_cents,
         total_cents, expires_at)
       VALUES ($1, $2, $3, $4, $5, 'Persona Ejemplo', 'cliente.ejemplo@example.com', '+541143210000', $6, 'pickup',
         'Retiro ejemplo', 100000, 0, 100000, now())`,
      [
        code,
        `${code.replace('-', '')}TokenEjemplo1234`.slice(0, 22),
        customer,
        status,
        cancelReason,
        method,
      ],
    );

  it('sin pedidos, o con pedidos entregados o cancelados, se puede dar de baja', async () => {
    expect(await guard().hasOrdersInProgress(customer)).toBe(false);
    await insertOrder('EM-AAAAA1', 'delivered', null);
    await insertOrder('EM-AAAAA2', 'cancelled', 'expired');
    expect(await guard().hasOrdersInProgress(customer)).toBe(false);
  });

  it('con un pedido pendiente, pagado o en preparación, no', async () => {
    await insertOrder('EM-AAAAA3', 'pending_payment', null);
    expect(await guard().hasOrdersInProgress(customer)).toBe(true);
  });
});
