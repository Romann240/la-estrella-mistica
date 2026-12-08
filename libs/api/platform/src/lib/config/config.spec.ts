import { FakeClock, SystemClock } from '../clock/clock';
import { ConfigError, loadConfig } from './config';

const valid = {
  DATABASE_URL: 'postgres://u:p@localhost:5432/estrella',
  EMAIL_FROM: 'Ejemplo <no-responder@example.com>',
  AUTH_SECRET: 'x'.repeat(32),
  TOTP_ENC_KEY: Buffer.alloc(32, 1).toString('base64'),
};

describe('D1: configuración validada al arrancar', () => {
  it('con lo mínimo levanta y completa los valores por defecto', () => {
    const config = loadConfig(valid);
    expect(config.values).toMatchObject({
      NODE_ENV: 'development',
      API_PORT: 3000,
      EMAIL_TRANSPORT: 'smtp',
      SMTP_PORT: 1025,
    });
    expect(config.isProduction).toBe(false);
  });

  it('si falta una variable, falla y dice cuál (sin mostrar valores)', () => {
    const { DATABASE_URL: _omit, ...missing } = valid;
    expect(() => loadConfig(missing)).toThrow(ConfigError);
    expect(() => loadConfig(missing)).toThrow(/DATABASE_URL/);
    try {
      loadConfig({ ...valid, AUTH_SECRET: 'corto-y-secreto' });
    } catch (error) {
      expect((error as Error).message).toMatch(/AUTH_SECRET/);
      expect((error as Error).message).not.toContain('corto-y-secreto');
    }
  });

  it('TOTP_ENC_KEY tiene que ser una clave de 32 bytes', () => {
    expect(() =>
      loadConfig({ ...valid, TOTP_ENC_KEY: Buffer.alloc(16).toString('base64') }),
    ).toThrow(/TOTP_ENC_KEY/);
  });

  it('con Resend hace falta la API key', () => {
    expect(() => loadConfig({ ...valid, EMAIL_TRANSPORT: 'resend' })).toThrow(/RESEND_API_KEY/);
    expect(
      loadConfig({ ...valid, EMAIL_TRANSPORT: 'resend', RESEND_API_KEY: 're_ejemplo' }).values
        .EMAIL_TRANSPORT,
    ).toBe('resend');
  });
});

describe('D5: reloj inyectable', () => {
  it('el reloj falso arranca fijo y avanza a pedido', () => {
    const clock = new FakeClock('2026-12-07T12:00:00Z');
    expect(clock.now().toISOString()).toBe('2026-12-07T12:00:00.000Z');
    clock.advanceMinutes(15);
    expect(clock.now().toISOString()).toBe('2026-12-07T12:15:00.000Z');
    clock.set('2027-01-01T00:00:00Z');
    expect(clock.now().getUTCFullYear()).toBe(2027);
  });

  it('el reloj del sistema da la hora actual', () => {
    expect(Math.abs(new SystemClock().now().getTime() - Date.now())).toBeLessThan(1000);
  });
});
