import type { CookieOptions } from 'express';
import type { AppConfig } from '../config/config';

/** Cookie de sesión del cliente (D6 del 04). */
export const CUSTOMER_SESSION_COOKIE = 'em_sid';
/** Cookie de sesión del admin (D6 del 04). */
export const ADMIN_SESSION_COOKIE = 'em_admin_sid';
/** Paso intermedio del ingreso del admin (entre el código por email y el TOTP). */
export const ADMIN_CHALLENGE_COOKIE = 'em_admin_challenge';

/**
 * Opciones comunes: `SameSite=Lax`, ruta `/` y `Secure` en producción (en desarrollo y en
 * los tests la API corre por HTTP). `httpOnly` es `true` salvo para la cookie del CSRF.
 */
export function cookieOptions(
  config: AppConfig,
  options: { httpOnly?: boolean; maxAgeMs?: number } = {},
): CookieOptions {
  return {
    httpOnly: options.httpOnly ?? true,
    secure: config.isProduction,
    sameSite: 'lax',
    path: '/',
    ...(options.maxAgeMs === undefined ? {} : { maxAge: options.maxAgeMs }),
  };
}
