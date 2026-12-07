import { defineEndpoint } from '../common/endpoint';
import {
  AdminLoginStep,
  AdminMe,
  RecoveryCodeBody,
  RequestAdminCodeBody,
  TotpCodeBody,
  TotpConfirmResult,
  TotpSetup,
  VerifyAdminCodeBody,
} from './schemas';

/**
 * Acceso del admin (flujo 8, R-AUTH-04 y R-AUTH-05): código por email y después TOTP o un
 * código de recuperación. Entre un paso y otro, un desafío temporal en una cookie HttpOnly:
 * si falta o venció, `UNAUTHENTICATED`.
 */
export const adminAuthEndpoints = {
  requestCode: defineEndpoint({
    method: 'POST',
    path: 'admin/auth/request-code',
    summary: 'Manda el código por email si la cuenta es de un admin activo; responde siempre igual',
    auth: 'public',
    body: RequestAdminCodeBody,
    response: null,
    responseKind: 'empty',
    successStatus: 202,
    errors: ['RATE_LIMITED'],
  }),
  verifyCode: defineEndpoint({
    method: 'POST',
    path: 'admin/auth/verify-code',
    summary: 'Valida el código por email y dice si sigue el alta del TOTP o el segundo factor',
    auth: 'public',
    body: VerifyAdminCodeBody,
    response: AdminLoginStep,
    errors: ['CODE_INVALID', 'CODE_EXPIRED', 'CODE_ATTEMPTS_EXCEEDED', 'RATE_LIMITED'],
  }),
  totpSetup: defineEndpoint({
    method: 'POST',
    path: 'admin/auth/totp/setup',
    summary: 'Genera el secreto TOTP y la URI otpauth para el QR (solo si el admin no tiene TOTP)',
    auth: 'public',
    response: TotpSetup,
    errors: ['UNAUTHENTICATED', 'TOTP_ALREADY_ENABLED'],
  }),
  totpConfirm: defineEndpoint({
    method: 'POST',
    path: 'admin/auth/totp/confirm',
    summary:
      'Confirma el TOTP con el primer código: abre la sesión y devuelve los 10 códigos de recuperación',
    auth: 'public',
    body: TotpCodeBody,
    response: TotpConfirmResult,
    errors: ['UNAUTHENTICATED', 'TOTP_INVALID', 'RATE_LIMITED'],
  }),
  totpVerify: defineEndpoint({
    method: 'POST',
    path: 'admin/auth/totp/verify',
    summary: 'Segundo factor con el código de la app: abre la sesión de 12 horas',
    auth: 'public',
    body: TotpCodeBody,
    response: AdminMe,
    errors: ['UNAUTHENTICATED', 'TOTP_SETUP_REQUIRED', 'TOTP_INVALID', 'RATE_LIMITED'],
  }),
  recovery: defineEndpoint({
    method: 'POST',
    path: 'admin/auth/recovery',
    summary: 'Segundo factor con un código de recuperación (se gasta): abre la sesión',
    auth: 'public',
    body: RecoveryCodeBody,
    response: AdminMe,
    errors: ['UNAUTHENTICATED', 'RECOVERY_CODE_INVALID', 'RATE_LIMITED'],
  }),
  logout: defineEndpoint({
    method: 'POST',
    path: 'admin/auth/logout',
    summary: 'Cierra la sesión del admin',
    auth: 'admin',
    response: null,
    responseKind: 'empty',
    errors: [],
  }),
  me: defineEndpoint({
    method: 'GET',
    path: 'admin/me',
    summary: 'El admin con sesión',
    auth: 'admin',
    response: AdminMe,
    errors: [],
  }),
};
