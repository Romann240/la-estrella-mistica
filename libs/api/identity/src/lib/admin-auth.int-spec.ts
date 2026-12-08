import { createHash } from 'node:crypto';
import { createTestApp, type TestApp, type TestClient } from '@estrella/api/platform/testing';
import { ApiIdentityModule } from './api-identity.module';
import { AdminAuthService } from './admin-auth.service';
import { TotpService } from './totp.service';

describe('ingreso del admin (D11, flujo 8)', () => {
  let t: TestApp;
  let n = 0;
  const newEmail = () => `admin.ejemplo.${++n}@example.com`;

  beforeAll(async () => {
    t = await createTestApp({ imports: [ApiIdentityModule] });
  });
  afterAll(async () => {
    await t.close();
  });
  // Ventanas de los límites de intentos limpias en cada test (la más larga es de 60 minutos).
  beforeEach(() => t.clock.advanceMinutes(61));

  const totp = () => t.app.get(TotpService);
  const admins = () => t.app.get(AdminAuthService);

  async function createAdmin(): Promise<string> {
    const email = newEmail();
    await admins().createAdmin(email);
    return email;
  }

  /** Código por email: devuelve el cliente con el desafío y lo que sigue. */
  async function startLogin(email: string): Promise<{ client: TestClient; next: string }> {
    const client = await t.client();
    const code = await t.mail.nextCodeFor(email, () =>
      client.post('admin/auth/request-code', { email }).expect(202),
    );
    const response = await client.post('admin/auth/verify-code', { email, code }).expect(200);
    return { client, next: response.body.next };
  }

  /** Alta completa con TOTP: devuelve el cliente con sesión, el secreto y los códigos de recuperación. */
  async function enroll(email: string) {
    const { client, next } = await startLogin(email);
    expect(next).toBe('totp_setup');
    const setup = await client.post('admin/auth/totp/setup').expect(200);
    const confirm = await client
      .post('admin/auth/totp/confirm', { code: totp().currentCode(setup.body.secret) })
      .expect(200);
    return {
      client,
      secret: setup.body.secret as string,
      recoveryCodes: confirm.body.recoveryCodes as string[],
    };
  }

  it('R-AUTH-04: flujo completo con código por email, alta del TOTP y segundo ingreso', async () => {
    const email = await createAdmin();
    const { client, secret, recoveryCodes } = await enroll(email);
    expect(recoveryCodes).toHaveLength(10);
    expect(new Set(recoveryCodes).size).toBe(10);
    const me = await client.get('admin/me').expect(200);
    expect(me.body).toMatchObject({ email, totpEnabled: true, recoveryCodesLeft: 10 });

    const second = await startLogin(email);
    expect(second.next).toBe('second_factor');
    t.clock.advance(30_000);
    await second.client
      .post('admin/auth/totp/verify', { code: totp().currentCode(secret) })
      .expect(200);
    await second.client.get('admin/me').expect(200);
  });

  it('R-AUTH-11: el secreto TOTP se guarda cifrado', async () => {
    const email = await createAdmin();
    const { secret } = await enroll(email);
    const row = await t.database.pool.query<{ totp_secret_enc: Buffer }>(
      `SELECT totp_secret_enc FROM identity_accounts WHERE email = $1`,
      [email],
    );
    const stored = row.rows[0]!.totp_secret_enc;
    expect(stored.length).toBeGreaterThan(28);
    expect(stored.toString('latin1')).not.toContain(secret);
  });

  it('R-AUTH-02: el código vence a los 15 minutos', async () => {
    const email = await createAdmin();
    const client = await t.client();
    await client.post('admin/auth/request-code', { email }).expect(202);
    const code = await t.mail.codeFor(email);
    t.clock.advanceMinutes(16);
    const response = await client.post('admin/auth/verify-code', { email, code }).expect(422);
    expect(response.body.code).toBe('CODE_EXPIRED');
  });

  it('R-AUTH-02: 5 intentos fallidos bloquean el código, aunque después llegue el correcto', async () => {
    const email = await createAdmin();
    const client = await t.client();
    await client.post('admin/auth/request-code', { email }).expect(202);
    const code = await t.mail.codeFor(email);
    const wrong = code === '000000' ? '111111' : '000000';
    for (const left of [4, 3, 2, 1]) {
      const response = await client
        .post('admin/auth/verify-code', { email, code: wrong })
        .expect(422);
      expect(response.body).toMatchObject({ code: 'CODE_INVALID', attemptsLeft: left });
    }
    const fifth = await client.post('admin/auth/verify-code', { email, code: wrong }).expect(422);
    expect(fifth.body.code).toBe('CODE_ATTEMPTS_EXCEEDED');
    const correct = await client.post('admin/auth/verify-code', { email, code }).expect(422);
    expect(correct.body.code).toBe('CODE_ATTEMPTS_EXCEEDED');
  });

  it('R-AUTH-04: un código de recuperación sirve una sola vez', async () => {
    const email = await createAdmin();
    const { recoveryCodes } = await enroll(email);
    const [first, second] = recoveryCodes as [string, string];

    const login1 = await startLogin(email);
    await login1.client.post('admin/auth/recovery', { code: first.toLowerCase() }).expect(200);

    const login2 = await startLogin(email);
    const reused = await login2.client.post('admin/auth/recovery', { code: first }).expect(422);
    expect(reused.body.code).toBe('RECOVERY_CODE_INVALID');
    const ok = await login2.client.post('admin/auth/recovery', { code: second }).expect(200);
    expect(ok.body.recoveryCodesLeft).toBe(8);
  });

  it('R-AUTH-05: la sesión del admin vence a las 12 horas, aunque se use', async () => {
    const email = await createAdmin();
    const { client } = await enroll(email);
    t.clock.advanceMinutes(11 * 60 + 59);
    await client.get('admin/me').expect(200);
    t.clock.advanceMinutes(2);
    const expired = await client.get('admin/me').expect(401);
    expect(expired.body.code).toBe('SESSION_EXPIRED');
  });

  it('R-AUTH-06: sin el token CSRF, 403 CSRF_INVALID', async () => {
    const email = await createAdmin();
    const client = await t.client();
    const response = await client
      .post('admin/auth/request-code', { email }, { csrf: false })
      .expect(403);
    expect(response.body.code).toBe('CSRF_INVALID');
  });

  it('D11: request-code responde igual si la cuenta no existe, y no manda nada', async () => {
    const client = await t.client();
    const email = 'nadie.ejemplo@example.com';
    await client.post('admin/auth/request-code', { email }).expect(202);
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(await t.mail.countFor(email)).toBe(0);
    const verify = await client
      .post('admin/auth/verify-code', { email, code: '123456' })
      .expect(422);
    expect(verify.body.code).toBe('CODE_EXPIRED');
  });

  it('R-AUTH-08: pasado el límite de pedidos de código, 429 RATE_LIMITED con la espera', async () => {
    const email = await createAdmin();
    const client = await t.client();
    for (let i = 0; i < 5; i++) await client.post('admin/auth/request-code', { email }).expect(202);
    const limited = await client.post('admin/auth/request-code', { email }).expect(429);
    expect(limited.body.code).toBe('RATE_LIMITED');
    expect(limited.body.retryAfterSeconds).toBeGreaterThan(0);
    t.clock.advanceMinutes(16);
    await client.post('admin/auth/request-code', { email }).expect(202);
  });

  it('sin el paso intermedio no se puede configurar ni verificar el TOTP', async () => {
    const client = await t.client();
    expect((await client.post('admin/auth/totp/setup').expect(401)).body.code).toBe(
      'UNAUTHENTICATED',
    );
    expect(
      (await client.post('admin/auth/totp/verify', { code: '123456' }).expect(401)).body.code,
    ).toBe('UNAUTHENTICATED');
    expect((await client.get('admin/me').expect(401)).body.code).toBe('UNAUTHENTICATED');
  });

  it('el paso intermedio vence a los 10 minutos', async () => {
    const email = await createAdmin();
    const { client } = await startLogin(email);
    t.clock.advanceMinutes(11);
    await client.post('admin/auth/totp/setup').expect(401);
  });

  it('con el TOTP activo no se puede volver a configurar, y un código equivocado es TOTP_INVALID', async () => {
    const email = await createAdmin();
    await enroll(email);
    const { client } = await startLogin(email);
    expect((await client.post('admin/auth/totp/setup').expect(409)).body.code).toBe(
      'TOTP_ALREADY_ENABLED',
    );
    expect(
      (await client.post('admin/auth/totp/verify', { code: '000000' }).expect(422)).body.code,
    ).toBe('TOTP_INVALID');
  });

  it('R-AUTH-07: en la base se guarda el hash del id de sesión, nunca el id', async () => {
    const email = await createAdmin();
    const { client, next } = await startLogin(email);
    expect(next).toBe('totp_setup');
    const setup = await client.post('admin/auth/totp/setup').expect(200);
    const confirm = await client
      .post('admin/auth/totp/confirm', { code: totp().currentCode(setup.body.secret) })
      .expect(200);
    const cookie = ([] as string[])
      .concat(confirm.headers['set-cookie'] ?? [])
      .find((value) => value.startsWith('em_admin_sid='));
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    const token = cookie!.split(';')[0]!.split('=')[1]!;
    const rows = await t.database.pool.query<{ token_hash: Buffer }>(
      `SELECT token_hash FROM identity_sessions WHERE token_hash = $1`,
      [createHash('sha256').update(token).digest()],
    );
    expect(rows.rowCount).toBe(1);
    const raw = await t.database.pool.query(
      `SELECT 1 FROM identity_sessions WHERE encode(token_hash, 'escape') LIKE $1`,
      [`%${token}%`],
    );
    expect(raw.rowCount).toBe(0);
  });

  it('logout cierra la sesión', async () => {
    const email = await createAdmin();
    const { client } = await enroll(email);
    await client.post('admin/auth/logout').expect(204);
    await client.get('admin/me').expect(401);
  });

  it('R-AUTH-04: reset-totp borra el TOTP, cierra las sesiones y queda en la auditoría', async () => {
    const email = await createAdmin();
    const { client } = await enroll(email);
    expect(await admins().resetTotp(email)).toBe(true);
    await client.get('admin/me').expect(401);
    expect((await startLogin(email)).next).toBe('totp_setup');
    const audit = await t.database.pool.query(
      `SELECT action FROM audit_events WHERE action = 'totp_reset'`,
    );
    expect(audit.rowCount).toBeGreaterThan(0);
    expect(await admins().resetTotp('no.existe@example.com')).toBe(false);
  });
});
