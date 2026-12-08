import type { AuthAttemptScope } from '@estrella/contracts';

/**
 * Límites de intentos (R-AUTH-08, D8 del 04). Se cuentan en `identity_auth_attempts`, por
 * clave (email o IP) y ventana. Documentados en docs/domain/limites-de-intentos.md.
 *
 * - `counts: 'failures'` cuenta solo los intentos fallidos (ingresos, códigos);
 * - `counts: 'all'` cuenta todos los pedidos (los que mandan emails).
 */
export interface AttemptLimit {
  counts: 'failures' | 'all';
  windowMinutes: number;
  perSubject: number;
  perIp: number;
}

export const AUTH_LIMITS: Record<AuthAttemptScope, AttemptLimit> = {
  customer_login: { counts: 'failures', windowMinutes: 15, perSubject: 10, perIp: 50 },
  customer_code: { counts: 'failures', windowMinutes: 15, perSubject: 10, perIp: 50 },
  admin_code_request: { counts: 'all', windowMinutes: 15, perSubject: 5, perIp: 20 },
  admin_code: { counts: 'failures', windowMinutes: 15, perSubject: 10, perIp: 50 },
  admin_second_factor: { counts: 'failures', windowMinutes: 15, perSubject: 5, perIp: 20 },
  password_reset_request: { counts: 'all', windowMinutes: 60, perSubject: 5, perIp: 20 },
  tracking_lookup: { counts: 'all', windowMinutes: 1, perSubject: 30, perIp: 30 },
};

/** Duración de los códigos de un solo uso y cantidad de intentos (R-AUTH-02, ADR 0007). */
export const CODE_TTL_MINUTES = 15;
export const CODE_MAX_ATTEMPTS = 5;
/** Espera mínima para reenviar el código de verificación (D12 del 04). */
export const RESEND_CODE_SECONDS = 60;
/** Sesiones (R-AUTH-03 y R-AUTH-05). */
export const CUSTOMER_SESSION_DAYS = 30;
export const ADMIN_SESSION_HOURS = 12;
/** Paso intermedio del ingreso del admin. */
export const ADMIN_CHALLENGE_MINUTES = 10;
