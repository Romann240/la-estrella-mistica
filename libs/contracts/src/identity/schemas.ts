import { z } from 'zod';
import { Email, Id, OneTimeCode, Password, Phone, ShortText, TotpCode } from '../common/primitives';
import { AddressInput } from '../customers/schemas';

/**
 * Token CSRF de doble envío (R-AUTH-06): la API deja la cookie (legible por el front) y el
 * front la repite en el header en todo pedido que modifica estado. Son los nombres que
 * Angular usa por defecto en `withXsrfConfiguration`.
 */
export const CSRF_COOKIE_NAME = 'XSRF-TOKEN';
export const CSRF_HEADER_NAME = 'X-XSRF-TOKEN';

// --- Cliente ----------------------------------------------------------------------------

/** Registro dentro del checkout (flujo 1). La dirección es opcional: con retiro no hace falta. */
export const RegisterCustomerBody = z.strictObject({
  fullName: ShortText,
  email: Email,
  phone: Phone,
  password: Password,
  address: AddressInput.optional(),
});
export type RegisterCustomerBody = z.input<typeof RegisterCustomerBody>;

export const LoginBody = z.strictObject({ email: Email, password: z.string().min(1).max(128) });
export type LoginBody = z.infer<typeof LoginBody>;

export const VerifyEmailBody = z.strictObject({ code: OneTimeCode });
export type VerifyEmailBody = z.infer<typeof VerifyEmailBody>;

/** Responde siempre igual, exista o no la cuenta (R-AUTH-10). */
export const ForgotPasswordBody = z.strictObject({ email: Email });
export type ForgotPasswordBody = z.infer<typeof ForgotPasswordBody>;

/** Cambia la contraseña y cierra todas las sesiones del cliente (R-AUTH-10). */
export const ResetPasswordBody = z.strictObject({
  email: Email,
  code: OneTimeCode,
  password: Password,
});
export type ResetPasswordBody = z.infer<typeof ResetPasswordBody>;

// --- Admin (flujo 8) --------------------------------------------------------------------

export const RequestAdminCodeBody = z.strictObject({ email: Email });
export type RequestAdminCodeBody = z.infer<typeof RequestAdminCodeBody>;

export const VerifyAdminCodeBody = z.strictObject({ email: Email, code: OneTimeCode });
export type VerifyAdminCodeBody = z.infer<typeof VerifyAdminCodeBody>;

/**
 * Qué sigue después del código por email. El desafío temporal viaja en una cookie HttpOnly,
 * nunca en el cuerpo.
 */
export const AdminLoginStep = z.object({ next: z.enum(['totp_setup', 'second_factor']) });
export type AdminLoginStep = z.infer<typeof AdminLoginStep>;

/** Alta del TOTP: el panel dibuja el QR con la URI y muestra el secreto para cargarlo a mano. */
export const TotpSetup = z.object({
  otpauthUri: z.string().startsWith('otpauth://totp/'),
  secret: z.string().regex(/^[A-Z2-7]+=*$/),
});
export type TotpSetup = z.infer<typeof TotpSetup>;

export const TotpCodeBody = z.strictObject({ code: TotpCode });
export type TotpCodeBody = z.infer<typeof TotpCodeBody>;

/** Código de recuperación. El formato exacto lo fija el 04; acá solo se acota. */
export const RecoveryCodeBody = z.strictObject({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9-]{8,32}$/),
});
export type RecoveryCodeBody = z.infer<typeof RecoveryCodeBody>;

export const AdminMe = z.object({
  id: Id,
  email: Email,
  totpEnabled: z.boolean(),
  recoveryCodesLeft: z.int().min(0).max(10),
});
export type AdminMe = z.infer<typeof AdminMe>;

/** Al confirmar el TOTP: la sesión y los 10 códigos de recuperación, que se muestran una sola vez. */
export const TotpConfirmResult = z.object({
  admin: AdminMe,
  recoveryCodes: z.array(z.string()).length(10),
});
export type TotpConfirmResult = z.infer<typeof TotpConfirmResult>;
