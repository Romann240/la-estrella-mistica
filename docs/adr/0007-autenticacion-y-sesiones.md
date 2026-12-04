# 0007 · Autenticación de admins y clientes, y sesiones

- **Estado:** aceptada
- **Fecha:** 2026-12-03
- **Reglas:** `R-AUTH-*` y `R-CUST-*` en [`../domain/reglas.md`](../domain/reglas.md)

## Contexto

Para comprar hace falta una cuenta con el email verificado, pero la cuenta no puede ser un muro: el registro y la verificación ocurren dentro del checkout. Los admins tocan stock, pedidos y reembolsos: necesitan un segundo factor.

## Decisión

- **Módulos** (D17):
  - `identity` autentica a admins y clientes: cuentas (`kind` = `admin` o `customer`), credenciales, sesiones, códigos de un solo uso, códigos de recuperación e intentos.
  - `customers` guarda el perfil, las direcciones y los favoritos. El perfil usa el mismo id que la cuenta.
  - Un cliente necesita el email verificado para crear un pedido (`EMAIL_NOT_VERIFIED`).
- **Cliente** (D18):
  - Email y contraseña. La contraseña tiene mínimo 8 caracteres y se guarda con **argon2id**.
  - Verificación de email y recuperación de contraseña con un **código de 6 dígitos** por email, que vence a los **15 minutos** y admite **5 intentos**.
  - Sesión de **30 días deslizantes**.
- **Admin** (D19):
  - Sin contraseña: código de 6 dígitos por email (mismos parámetros que el cliente) **más TOTP obligatorio**.
  - 10 códigos de recuperación de un solo uso, guardados con hash.
  - Un comando de CLI `admin:reset-totp` para resetear el TOTP de un admin (runbook en el prompt que lo implementa).
  - Sesión de **12 horas** (absolutas).
- **Sesiones** (D20):
  - Cookie `HttpOnly`, `Secure`, `SameSite=Lax`.
  - **CSRF de doble envío:** una cookie legible con el token, que el front repite en un header en cada request que modifica estado.
  - En la tabla se guarda el **hash** (SHA-256) del id de sesión, nunca el id.
  - Los intentos fallidos se cuentan en Postgres, por email y por IP.
- **Email único por tipo de cuenta**, comparado en minúsculas.

## Alternativas descartadas

- **JWT en `localStorage`:** expuesto a XSS y difícil de revocar.
- **JWT en cookie sin estado:** no se puede cerrar una sesión puntual ni ver las activas.
- **Login social (Google, Facebook):** suma dependencias externas y datos personales que no hacen falta en la Fase 1.
- **Contraseña para el admin:** un secreto más que se reutiliza; el código por email más TOTP es más fuerte y más simple de operar.
- **Magic link en lugar de código:** saca al cliente del checkout (abre otra pestaña o el cliente de correo del celular).

## Consecuencias

- El email transaccional (verificación, recuperación y código del admin) es crítico: `EmailSender` con Mailpit en desarrollo (ADR 0009).
- Registrar con un email existente responde `EMAIL_ALREADY_REGISTERED`: revela que la cuenta existe. Se acepta por la experiencia en el checkout, con límite de intentos. La recuperación de contraseña, en cambio, siempre responde igual.
- Hace falta el runbook de `admin:reset-totp` y otro de alta del primer admin (seed con `SEED_ADMIN_EMAIL`).
