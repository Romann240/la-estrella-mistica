# Runbooks

Pasos para las tareas que **hace una persona con credenciales** (GitHub, VPS, DNS, bucket, Resend, Mercado Pago). Claude Code los escribe; nunca los ejecuta contra servicios reales sin aprobación explícita en el chat.

**Formato de cada runbook:**

- Cuándo se hace y qué necesita antes.
- Pasos numerados, con los comandos de a uno por línea.
- Cómo verificar que quedó bien.
- Cómo volver atrás, si aplica.
- Nunca un secreto real: se usan nombres de variables y `A VALIDAR`.

| Runbook | Cuándo | Lo escribe |
| --- | --- | --- |
| [github.md](github.md) | Repo, protección de `main` (después del merge del 02) y PR en borrador desde la web | 01 y 02 |
| [worktrees.md](worktrees.md) | Después del merge del 02: crear, usar y limpiar los worktrees | 02 |
| `mercadopago.md` | Antes del 07-BACK: aplicación de Checkout Pro y credenciales | A COMPLETAR EN EL 07 |
| `admin-reset-totp.md` | Cuando un admin pierde el TOTP y los códigos de recuperación | A COMPLETAR EN EL 04 |
| `staging.md` | Antes del 09: VPS, dominio, DNS y secretos de GitHub | A COMPLETAR EN EL 09 |
| `produccion.md` | Antes del 10: Resend, proveedor S3, credenciales de producción y backups | A COMPLETAR EN EL 10 |
