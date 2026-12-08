import { VerifiedCustomerGuard } from '@estrella/api/identity';
import { Endpoint } from '@estrella/api/platform';
import { createTestApp, type TestApp, type TestClient } from '@estrella/api/platform/testing';
import { defineEndpoint } from '@estrella/contracts';
import { Controller, Global, Module, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { AccountDeletionGuard } from './account-deletion';
import { ApiCustomersModule } from './api-customers.module';

/** Endpoint de prueba que exige el email verificado, como `POST orders` del 06. */
const purchase = defineEndpoint({
  method: 'POST',
  path: 'test/compra',
  summary: 'Prueba de VerifiedCustomerGuard',
  auth: 'customer',
  response: z.object({ ok: z.literal(true) }),
  errors: ['EMAIL_NOT_VERIFIED'],
});

@Controller()
class PurchaseController {
  @Endpoint(purchase)
  @UseGuards(VerifiedCustomerGuard)
  buy() {
    return { ok: true as const };
  }
}

const deletion = { blocked: false };

/** Reemplaza a orders: decide si hay pedidos en curso. */
@Global()
@Module({
  providers: [
    {
      provide: AccountDeletionGuard,
      useValue: { hasOrdersInProgress: async () => deletion.blocked },
    },
  ],
  exports: [AccountDeletionGuard],
})
class FakeOrdersModule {}

@Module({ imports: [ApiCustomersModule], controllers: [PurchaseController] })
class TestCustomersModule {}

describe('cliente: registro, verificación, ingreso, perfil y baja (D12 y D13)', () => {
  let t: TestApp;
  let n = 0;
  const newEmail = () => `cliente.ejemplo.${++n}@example.com`;
  const PASSWORD = 'contraseña-de-ejemplo';
  const address = {
    recipientName: 'Persona Ejemplo',
    street: 'Calle Ejemplo',
    streetNumber: '123',
    city: 'Ciudad Ejemplo',
    provinceCode: 'AR-B',
    postalCode: '1900',
  };

  beforeAll(async () => {
    t = await createTestApp({ imports: [FakeOrdersModule, TestCustomersModule] });
  });
  afterAll(async () => {
    await t.close();
  });
  beforeEach(() => {
    t.clock.advanceMinutes(61);
    deletion.blocked = false;
  });

  async function register(
    email = newEmail(),
    extra: object = {},
  ): Promise<{ client: TestClient; email: string; code: string }> {
    const client = await t.client();
    let response: { body: unknown } | undefined;
    const code = await t.mail.nextCodeFor(email, async () => {
      response = await client
        .post('auth/customer/register', {
          fullName: 'Persona Ejemplo',
          email,
          phone: '11 4321-0000',
          password: PASSWORD,
          ...extra,
        })
        .expect(201);
    });
    expect(response?.body).toMatchObject({ email, emailVerified: false });
    return { client, email, code };
  }

  async function registerVerified(): Promise<{ client: TestClient; email: string }> {
    const { client, email, code } = await register();
    await client.post('auth/customer/verify-email', { code }).expect(200);
    return { client, email };
  }

  async function login(email: string, password = PASSWORD): Promise<TestClient> {
    const client = await t.client();
    await client.post('auth/customer/login', { email, password }).expect(200);
    return client;
  }

  it('R-CUST-01: registro, código en Mailpit, verificación e ingreso', async () => {
    const { client, email, code } = await register(undefined, { address });
    const message = await t.mail.latestFor(email);
    expect(message.subject).toContain(code);
    expect(message.text).toContain('Persona Ejemplo');

    const verified = await client.post('auth/customer/verify-email', { code }).expect(200);
    expect(verified.body).toMatchObject({ email, emailVerified: true, phone: '+541143210000' });
    expect(verified.body.defaultAddress).toMatchObject({ ...address, isDefault: true });

    const other = await login(email);
    const me = await other.get('me').expect(200);
    expect(me.body).toMatchObject({ email, emailVerified: true, fullName: 'Persona Ejemplo' });
  });

  it('R-ORDER-04: sin el email verificado no se puede comprar (VerifiedCustomerGuard)', async () => {
    const { client, code } = await register();
    const blocked = await client.post('test/compra').expect(403);
    expect(blocked.body.code).toBe('EMAIL_NOT_VERIFIED');
    await client.post('auth/customer/verify-email', { code }).expect(200);
    await client.post('test/compra').expect(200);
    const anonymous = await t.client();
    expect((await anonymous.post('test/compra').expect(401)).body.code).toBe('UNAUTHENTICATED');
  });

  it('R-AUTH-02: el código de verificación incorrecto descuenta intentos', async () => {
    const { client, code } = await register();
    const wrong = code === '000000' ? '111111' : '000000';
    const response = await client.post('auth/customer/verify-email', { code: wrong }).expect(422);
    expect(response.body).toMatchObject({ code: 'CODE_INVALID', attemptsLeft: 4 });
  });

  it('D12: el reenvío del código espera 60 segundos e invalida el anterior', async () => {
    const { client, email, code } = await register();
    const early = await client.post('auth/customer/resend-code').expect(429);
    expect(early.body.code).toBe('RATE_LIMITED');
    expect(early.body.retryAfterSeconds).toBeLessThanOrEqual(60);
    t.clock.advance(61_000);
    const fresh = await t.mail.nextCodeFor(email, () =>
      client.post('auth/customer/resend-code').expect(202),
    );
    // El código viejo ya no es el vigente: se compara contra el nuevo y no coincide.
    expect((await client.post('auth/customer/verify-email', { code }).expect(422)).body.code).toBe(
      'CODE_INVALID',
    );
    await client.post('auth/customer/verify-email', { code: fresh }).expect(200);
  });

  it('D12: login no revela si el email existe', async () => {
    const { email } = await registerVerified();
    const client = await t.client();
    const wrongPassword = await client
      .post('auth/customer/login', { email, password: 'otra-contraseña' })
      .expect(401);
    const unknown = await client
      .post('auth/customer/login', {
        email: 'nadie.ejemplo@example.com',
        password: 'otra-contraseña',
      })
      .expect(401);
    expect(wrongPassword.body).toEqual(unknown.body);
    expect(unknown.body.code).toBe('INVALID_CREDENTIALS');
  });

  it('R-AUTH-10: "olvidé mi contraseña" responde igual exista o no la cuenta', async () => {
    const { email } = await registerVerified();
    const client = await t.client();
    const known = await client.post('auth/customer/password/forgot', { email }).expect(202);
    const unknownEmail = 'tampoco.existe@example.com';
    const unknown = await client
      .post('auth/customer/password/forgot', { email: unknownEmail })
      .expect(202);
    expect(known.body).toEqual(unknown.body);
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(await t.mail.countFor(unknownEmail)).toBe(0);
  });

  it('R-AUTH-10: restablecer la contraseña cierra todas las sesiones', async () => {
    const { client, email } = await registerVerified();
    const other = await login(email);
    const resetClient = await t.client();
    const code = await t.mail.nextCodeFor(email, () =>
      resetClient.post('auth/customer/password/forgot', { email }).expect(202),
    );
    await resetClient
      .post('auth/customer/password/reset', { email, code, password: 'contraseña-nueva-1' })
      .expect(204);
    expect((await client.get('me').expect(401)).body.code).toBe('SESSION_EXPIRED');
    await other.get('me').expect(401);
    await t
      .client()
      .then((c) => c.post('auth/customer/login', { email, password: PASSWORD }).expect(401));
    await login(email, 'contraseña-nueva-1');
  });

  it('R-AUTH-03: la sesión del cliente dura 30 días y se desliza con el uso', async () => {
    const { client } = await registerVerified();
    t.clock.advanceMinutes(29 * 24 * 60);
    await client.get('me').expect(200);
    t.clock.advanceMinutes(29 * 24 * 60);
    await client.get('me').expect(200);
    t.clock.advanceMinutes(31 * 24 * 60);
    expect((await client.get('me').expect(401)).body.code).toBe('SESSION_EXPIRED');
  });

  it('R-AUTH-01: la contraseña tiene al menos 8 caracteres y se guarda con argon2id', async () => {
    const client = await t.client();
    const short = await client
      .post('auth/customer/register', {
        fullName: 'Ejemplo',
        email: newEmail(),
        phone: '11 4321-0000',
        password: '1234567',
      })
      .expect(400);
    expect(short.body.code).toBe('VALIDATION_FAILED');
    const { email } = await register();
    const row = await t.database.pool.query<{ password_hash: string }>(
      `SELECT password_hash FROM identity_accounts WHERE email = $1`,
      [email],
    );
    expect(row.rows[0]!.password_hash).toMatch(/^\$argon2id\$/);
  });

  it('R-AUTH-09: el email es único sin distinguir mayúsculas (EMAIL_ALREADY_REGISTERED)', async () => {
    const { email } = await register();
    const client = await t.client();
    const response = await client
      .post('auth/customer/register', {
        fullName: 'Otra',
        email: email.toUpperCase(),
        phone: '11 4321-0000',
        password: PASSWORD,
      })
      .expect(409);
    expect(response.body.code).toBe('EMAIL_ALREADY_REGISTERED');
  });

  it('D12: el teléfono se valida como argentino y se guarda en E.164', async () => {
    const client = await t.client();
    const invalid = await client
      .post('auth/customer/register', {
        fullName: 'Ejemplo',
        email: newEmail(),
        phone: '123456',
        password: PASSWORD,
      })
      .expect(400);
    expect(invalid.body).toMatchObject({ code: 'VALIDATION_FAILED', errors: [{ path: 'phone' }] });
    const { client: registered } = await register(undefined, { phone: '+54 9 11 2345-6789' });
    expect((await registered.get('me').expect(200)).body.phone).toBe('+5491123456789');
  });

  it('R-AUTH-08: después de 10 ingresos fallidos con un email, 429 RATE_LIMITED', async () => {
    const { email } = await registerVerified();
    const client = await t.client();
    for (let i = 0; i < 10; i++) {
      await client.post('auth/customer/login', { email, password: 'equivocada' }).expect(401);
    }
    const limited = await client
      .post('auth/customer/login', { email, password: PASSWORD })
      .expect(429);
    expect(limited.body.code).toBe('RATE_LIMITED');
  });

  it('logout cierra la sesión, y una sesión de cliente no sirve para el panel', async () => {
    const { client } = await registerVerified();
    expect((await client.get('admin/me').expect(401)).body.code).toBe('UNAUTHENTICATED');
    await client.post('auth/customer/logout').expect(204);
    await client.get('me').expect(401);
  });

  it('D13: el perfil cambia nombre y teléfono, pero no el email', async () => {
    const { client, email } = await registerVerified();
    const updated = await client
      .patch('me', { fullName: 'Nombre Nuevo', phone: '0351 422-0000' })
      .expect(200);
    expect(updated.body).toMatchObject({ fullName: 'Nombre Nuevo', phone: '+543514220000', email });
    await client.patch('me', { email: 'otro@example.com' }).expect(400);
  });

  it('R-CUST-02: direcciones, con una sola principal', async () => {
    const { client } = await registerVerified();
    const first = await client.post('me/addresses', address).expect(201);
    expect(first.body.isDefault).toBe(true);
    const second = await client
      .post('me/addresses', { ...address, street: 'Otra calle', isDefault: true })
      .expect(201);
    let list = await client.get('me/addresses').expect(200);
    expect(list.body.map((a: { id: string; isDefault: boolean }) => [a.id, a.isDefault])).toEqual([
      [second.body.id, true],
      [first.body.id, false],
    ]);
    await client
      .patch(`me/addresses/${first.body.id}`, { isDefault: true, city: 'Ciudad Nueva' })
      .expect(200);
    list = await client.get('me/addresses').expect(200);
    expect(list.body[0]).toMatchObject({
      id: first.body.id,
      isDefault: true,
      city: 'Ciudad Nueva',
    });
    expect(list.body.filter((a: { isDefault: boolean }) => a.isDefault)).toHaveLength(1);
    await client.delete(`me/addresses/${second.body.id}`).expect(204);

    const stranger = (await registerVerified()).client;
    expect((await stranger.delete(`me/addresses/${first.body.id}`).expect(404)).body.code).toBe(
      'NOT_FOUND',
    );
  });

  it('R-CUST-04: con pedidos en curso, la baja responde ACCOUNT_DELETION_BLOCKED', async () => {
    const { client } = await registerVerified();
    deletion.blocked = true;
    expect((await client.delete('me').expect(409)).body.code).toBe('ACCOUNT_DELETION_BLOCKED');
    await client.get('me').expect(200);
  });

  it('R-CUST-04: la baja borra credenciales, direcciones y sesiones, y anonimiza el perfil', async () => {
    const { client, email } = await registerVerified();
    await client.post('me/addresses', address).expect(201);
    const other = await login(email);
    const id = (await client.get('me').expect(200)).body.id as string;

    await client.delete('me').expect(204);
    await client.get('me').expect(401);
    await other.get('me').expect(401);
    await t
      .client()
      .then((c) => c.post('auth/customer/login', { email, password: PASSWORD }).expect(401));

    const rows = await t.database.pool.query(
      `SELECT a.email, a.password_hash, a.deleted_at, c.full_name, c.phone, c.anonymized_at,
              (SELECT count(*)::int FROM customers_addresses WHERE customer_id = a.id) AS addresses
         FROM identity_accounts a JOIN customers_customers c ON c.account_id = a.id WHERE a.id = $1`,
      [id],
    );
    expect(rows.rows[0]).toMatchObject({
      password_hash: null,
      full_name: 'Cliente dado de baja',
      phone: '',
      addresses: 0,
    });
    expect(rows.rows[0].email).not.toBe(email);
    expect(rows.rows[0].deleted_at).not.toBeNull();
    // El email queda libre para una cuenta nueva.
    await register(email);
  });
});
