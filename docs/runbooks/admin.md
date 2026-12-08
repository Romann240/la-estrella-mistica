# Runbook · Admins

Alta de un admin, primer ingreso y reseteo del TOTP (R-AUTH-04, ADR 0007). Los comandos se corren en Git Bash desde la carpeta del repo (o del worktree), con el `.env` apuntando a la base que corresponde.

## 1. Crear un admin

Antes: la base migrada (`pnpm db:migrate`).

```bash
pnpm api:admin create admin@tu-dominio.example
```

- Es idempotente: si ya existe, lo dice y no hace nada.
- El admin no tiene contraseña: entra con un código por email y el TOTP.
- Queda en la auditoría (`audit_events`, acción `created`).

**En desarrollo**, también se puede poner el email en el `.env` (`SEED_ADMIN_EMAIL=…`) y correr `pnpm db:seed`.

**Verificar:**

```bash
pnpm api:admin create admin@tu-dominio.example
```

Tiene que responder "Ya existía un admin con …".

## 2. Primer ingreso

1. En el panel (o con la API), pedí el código con el email del admin.
2. **En desarrollo** el email llega a Mailpit: http://localhost:8025. En producción, a la casilla real.
3. Ingresá el código: como el admin todavía no tiene TOTP, el panel muestra un QR.
4. Escanealo con una app autenticadora (Google Authenticator, Microsoft Authenticator, 1Password, Aegis) e ingresá el primer código de 6 dígitos.
5. **Guardá los 10 códigos de recuperación** que aparecen en ese momento: no se vuelven a mostrar. Cada uno sirve una sola vez.

La sesión del admin dura 12 horas, aunque se use.

## 3. Resetear el TOTP

Cuando un admin perdió el celular **y** los códigos de recuperación. Lo hace otra persona con acceso al servidor (o a la base).

```bash
pnpm api:admin reset-totp admin@tu-dominio.example
```

- Borra el secreto TOTP y los códigos de recuperación, y cierra todas las sesiones de ese admin.
- Queda en la auditoría (acción `totp_reset`, actor `system`).
- En el próximo ingreso, después del código por email, el panel vuelve a mostrar el QR (paso 2).

**Verificar:** el admin pide el código, lo ingresa y el panel le muestra el QR en lugar de pedirle el TOTP.

**Antes de resetear**, confirmá por otro canal que quien lo pide es el admin: el reseteo deja la cuenta con un solo factor (el email) hasta que configure el TOTP de nuevo.

## 4. Dar de baja a un admin

A COMPLETAR EN EL 08 (comando `pnpm api:admin disable <email>`). Mientras tanto, con SQL sobre la base: `UPDATE identity_accounts SET disabled_at = now() WHERE kind = 'admin' AND lower(email) = lower('…');`, y cerrar sus sesiones con `UPDATE identity_sessions SET revoked_at = now() WHERE account_id = '…' AND revoked_at IS NULL;`.
