import { defineEndpoint } from '../common/endpoint';
import { Me } from '../customers/schemas';
import {
  ForgotPasswordBody,
  LoginBody,
  RegisterCustomerBody,
  ResetPasswordBody,
  VerifyEmailBody,
} from './schemas';

const CODE_ERRORS = [
  'CODE_INVALID',
  'CODE_EXPIRED',
  'CODE_ATTEMPTS_EXCEEDED',
  'RATE_LIMITED',
] as const;

/** Acceso del cliente (ADR 0007, flujo 1). La sesión viaja en una cookie HttpOnly. */
export const identityEndpoints = {
  csrf: defineEndpoint({
    method: 'GET',
    path: 'auth/csrf',
    summary:
      'Deja la cookie del token CSRF; el front la llama antes del primer pedido que modifica estado',
    auth: 'public',
    response: null,
    responseKind: 'empty',
    errors: [],
  }),
  register: defineEndpoint({
    method: 'POST',
    path: 'auth/customer/register',
    summary: 'Crea la cuenta, abre la sesión y manda el código de verificación por email',
    auth: 'public',
    body: RegisterCustomerBody,
    response: Me,
    successStatus: 201,
    errors: ['EMAIL_ALREADY_REGISTERED', 'RATE_LIMITED'],
  }),
  verifyEmail: defineEndpoint({
    method: 'POST',
    path: 'auth/customer/verify-email',
    summary: 'Confirma el email con el código de 6 dígitos',
    auth: 'customer',
    body: VerifyEmailBody,
    response: Me,
    errors: [...CODE_ERRORS],
  }),
  resendCode: defineEndpoint({
    method: 'POST',
    path: 'auth/customer/resend-code',
    summary: 'Manda un código de verificación nuevo e invalida el anterior',
    auth: 'customer',
    response: null,
    responseKind: 'empty',
    successStatus: 202,
    errors: ['RATE_LIMITED'],
  }),
  login: defineEndpoint({
    method: 'POST',
    path: 'auth/customer/login',
    summary: 'Abre la sesión del cliente; si el email no está verificado, manda un código nuevo',
    auth: 'public',
    body: LoginBody,
    response: Me,
    errors: ['INVALID_CREDENTIALS', 'RATE_LIMITED'],
  }),
  logout: defineEndpoint({
    method: 'POST',
    path: 'auth/customer/logout',
    summary: 'Cierra la sesión del cliente',
    auth: 'customer',
    response: null,
    responseKind: 'empty',
    errors: [],
  }),
  forgotPassword: defineEndpoint({
    method: 'POST',
    path: 'auth/customer/password/forgot',
    summary: 'Manda un código para restablecer la contraseña; responde igual exista o no la cuenta',
    auth: 'public',
    body: ForgotPasswordBody,
    response: null,
    responseKind: 'empty',
    successStatus: 202,
    errors: ['RATE_LIMITED'],
  }),
  resetPassword: defineEndpoint({
    method: 'POST',
    path: 'auth/customer/password/reset',
    summary: 'Cambia la contraseña con el código y cierra todas las sesiones',
    auth: 'public',
    body: ResetPasswordBody,
    response: null,
    responseKind: 'empty',
    errors: [...CODE_ERRORS],
  }),
};
