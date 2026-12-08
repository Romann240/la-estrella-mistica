import { z } from 'zod';

/**
 * Configuración de la API, validada al arrancar (D1 del 04). Si falta o está mal una
 * variable, la app no levanta y dice cuál. Las variables salen del .env de la raíz
 * (`pnpm dev:env`) o del entorno del servidor.
 */
const Base64Key32 = z
  .string()
  .refine(
    (value) => Buffer.from(value, 'base64').length === 32,
    'tiene que ser una clave de 32 bytes en base64',
  );

export const ConfigSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    API_PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    DATABASE_URL: z.string().startsWith('postgres'),

    /** Remitente de los emails. El real es A VALIDAR. */
    EMAIL_FROM: z.string().regex(/@/, 'tiene que incluir una dirección de email'),
    /** `smtp` (Mailpit en desarrollo) o `resend` (producción, A COMPLETAR EN EL 10). */
    EMAIL_TRANSPORT: z.enum(['smtp', 'resend']).default('smtp'),
    SMTP_HOST: z.string().min(1).default('localhost'),
    SMTP_PORT: z.coerce.number().int().min(1).max(65_535).default(1025),
    RESEND_API_KEY: z.string().min(1).optional(),
    RESEND_BASE_URL: z.url().default('https://api.resend.com'),

    /** Firma la cookie del paso intermedio del ingreso del admin y los hashes de los códigos. */
    AUTH_SECRET: z.string().min(32, 'tiene que tener al menos 32 caracteres'),
    /** Cifra el secreto TOTP de los admins con AES-256-GCM (R-AUTH-11). */
    TOTP_ENC_KEY: Base64Key32,
  })
  .superRefine((config, ctx) => {
    if (config.EMAIL_TRANSPORT === 'resend' && !config.RESEND_API_KEY) {
      ctx.addIssue({
        code: 'custom',
        path: ['RESEND_API_KEY'],
        message: 'hace falta con EMAIL_TRANSPORT=resend',
      });
    }
  });

export type AppConfigValues = z.infer<typeof ConfigSchema>;

/** La configuración ya validada, inyectable. */
export class AppConfig {
  constructor(readonly values: AppConfigValues) {}

  get isProduction(): boolean {
    return this.values.NODE_ENV === 'production';
  }
}

export class ConfigError extends Error {}

/** Valida el entorno. El mensaje dice qué variable falta o está mal, sin mostrar valores. */
export function loadConfig(env: Record<string, string | undefined> = process.env): AppConfig {
  const result = ConfigSchema.safeParse(env);
  if (!result.success) {
    const problems = result.error.issues.map(
      (issue) => `- ${issue.path.join('.') || '(entorno)'}: ${issue.message}`,
    );
    throw new ConfigError(`La configuración de la API es inválida:\n${problems.join('\n')}`);
  }
  return new AppConfig(result.data);
}
