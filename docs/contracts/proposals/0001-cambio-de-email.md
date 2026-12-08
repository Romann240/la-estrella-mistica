# 0001 · Cambio de email del cliente con reverificación

- **Estado:** propuesta
- **Fecha:** 2026-12-07
- **Rol que propone:** back
- **Rama donde surgió:** `back/04-identity`
- **PR que la implementa:** (cuando exista) `contracts/cambio-de-email`

## Motivo

El prompt 04-BACK (D13) pide que el cliente pueda cambiar su email desde el perfil, verificándolo de nuevo. El contrato v1 no lo permite: `PATCH me` (`UpdateMeBody`) solo acepta `fullName` y `phone`. En el 04 se implementó el contrato tal como está y el cambio de email quedó afuera.

Reglas relacionadas: R-AUTH-02 (códigos de un solo uso), R-AUTH-09 (email único por tipo de cuenta), R-CUST-01 (para comprar hace falta el email verificado).

## Cambio propuesto

Dos endpoints nuevos en el grupo `customers`, para que el email no cambie hasta que se confirme el nuevo:

```ts
// Ilustrativo
requestEmailChange: defineEndpoint({
  method: 'POST',
  path: 'me/email',
  summary: 'Pide cambiar el email: manda un código al email nuevo',
  auth: 'customer',
  body: z.strictObject({ newEmail: Email, password: z.string().min(1) }),
  response: null,
  responseKind: 'empty',
  successStatus: 202,
  errors: ['INVALID_CREDENTIALS', 'EMAIL_ALREADY_REGISTERED', 'RATE_LIMITED'],
}),
confirmEmailChange: defineEndpoint({
  method: 'POST',
  path: 'me/email/confirm',
  summary: 'Confirma el email nuevo con el código',
  auth: 'customer',
  body: z.strictObject({ code: OneTimeCode }),
  response: Me,
  errors: ['CODE_INVALID', 'CODE_EXPIRED', 'CODE_ATTEMPTS_EXCEEDED', 'EMAIL_ALREADY_REGISTERED'],
}),
```

- Pide la contraseña actual, para que una sesión robada no pueda tomar la cuenta.
- Hace falta un propósito nuevo en `OneTimeCodePurpose` (`email_change`) y guardar el email pendiente (una columna `pending_email` en `identity_accounts`, o una tabla aparte).
- Es compatible: agrega endpoints y un valor de enum; no cambia nada existente.

## Impacto

- **Front:** una pantalla o un paso en "Mi cuenta" para cambiar el email, con el código.
- **Back:** los dos endpoints en customers; el propósito nuevo y la migración del enum y del email pendiente; avisar por email a la dirección vieja.
- **`docs/domain/`:** `reglas.md` (regla nueva del cambio de email), `modelo-de-datos.md` (email pendiente y enum), `flujos.md`.

## Alternativa

- **Agregar `email` a `PATCH me` y marcar el email como no verificado:** si el cliente se equivoca al escribirlo, pierde el acceso a la cuenta (los códigos llegan a una dirección que no es suya). Se descarta.
- **No permitir el cambio en la Fase 1:** el cliente puede dar de baja la cuenta y crear otra. Es lo que queda mientras esta propuesta no se acepte.

## Tipo local mientras tanto

Ninguno: el 04 no implementa el cambio de email.
