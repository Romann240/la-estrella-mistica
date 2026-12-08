# Límites de intentos

Valores de R-AUTH-08 (D8 del 04). Están en código, en `libs/api/identity/src/lib/limits.ts` (`AUTH_LIMITS`): si cambian ahí, se actualiza esta tabla. Se cuentan en `identity_auth_attempts`, por clave (el email en minúsculas, el id de la cuenta o el token hasheado) y por IP, dentro de una ventana móvil. Pasado el límite, la API responde `429 RATE_LIMITED` con `retryAfterSeconds`.

Son valores técnicos de seguridad, no de negocio: se pueden ajustar con lo que muestre staging.

| Alcance (`scope`) | Qué cuenta | Ventana | Por clave | Por IP | Dónde se usa |
| --- | --- | --- | --- | --- | --- |
| `customer_login` | Fallidos | 15 min | 10 por email | 50 | Ingreso del cliente; también el registro con un email que ya existe |
| `customer_code` | Fallidos | 15 min | 10 por cuenta o email | 50 | Verificación del email y restablecer la contraseña |
| `admin_code_request` | Todos | 15 min | 5 por email | 20 | Pedido del código del admin (exista o no la cuenta) |
| `admin_code` | Fallidos | 15 min | 10 por email | 50 | Verificación del código del admin |
| `admin_second_factor` | Fallidos | 15 min | 5 por cuenta | 20 | TOTP y códigos de recuperación |
| `password_reset_request` | Todos | 60 min | 5 por email | 20 | "Olvidé mi contraseña" |
| `tracking_lookup` | Todos | 1 min | 30 | 30 | Seguimiento público (A COMPLETAR EN EL 06) |

**Otros tiempos** (también en `limits.ts`):

| Qué | Valor | Regla |
| --- | --- | --- |
| Vencimiento de los códigos de un solo uso (cliente y admin) | 15 minutos | R-AUTH-02, ADR 0007 |
| Intentos por código | 5 | R-AUTH-02 |
| Espera para reenviar el código de verificación | 60 segundos | D12 del 04 |
| Sesión del cliente | 30 días, se desliza con el uso | R-AUTH-03 |
| Sesión del admin | 12 horas absolutas | R-AUTH-05 |
| Paso intermedio del ingreso del admin (cookie firmada) | 10 minutos | Decisión del 04 |

La purga de `identity_auth_attempts` es A COMPLETAR EN EL 08.
