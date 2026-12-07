import { z } from 'zod';

/**
 * Catálogo cerrado de `code` de error (docs/domain/errores.md, ADR 0008).
 * Un `code` nunca se renombra ni se reutiliza; agregar uno es un cambio de contrato.
 * `status` es el estado HTTP con el que responde la API.
 */
export const errorCatalog = {
  // Comunes
  VALIDATION_FAILED: { status: 400, module: 'common' },
  UNAUTHENTICATED: { status: 401, module: 'common' },
  SESSION_EXPIRED: { status: 401, module: 'common' },
  FORBIDDEN: { status: 403, module: 'common' },
  CSRF_INVALID: { status: 403, module: 'common' },
  NOT_FOUND: { status: 404, module: 'common' },
  RATE_LIMITED: { status: 429, module: 'common' },
  INTERNAL_ERROR: { status: 500, module: 'common' },
  IDEMPOTENCY_KEY_MISSING: { status: 400, module: 'common' },
  IDEMPOTENCY_KEY_REUSED: { status: 422, module: 'common' },
  IDEMPOTENCY_REQUEST_IN_PROGRESS: { status: 409, module: 'common' },

  // identity
  INVALID_CREDENTIALS: { status: 401, module: 'identity' },
  EMAIL_ALREADY_REGISTERED: { status: 409, module: 'identity' },
  EMAIL_NOT_VERIFIED: { status: 403, module: 'identity' },
  CODE_INVALID: { status: 422, module: 'identity' },
  CODE_EXPIRED: { status: 422, module: 'identity' },
  CODE_ATTEMPTS_EXCEEDED: { status: 422, module: 'identity' },
  TOTP_SETUP_REQUIRED: { status: 403, module: 'identity' },
  TOTP_ALREADY_ENABLED: { status: 409, module: 'identity' },
  TOTP_INVALID: { status: 422, module: 'identity' },
  RECOVERY_CODE_INVALID: { status: 422, module: 'identity' },

  // customers
  ACCOUNT_DELETION_BLOCKED: { status: 409, module: 'customers' },

  // catalog
  PRODUCT_NOT_AVAILABLE: { status: 422, module: 'catalog' },
  VARIANT_NOT_AVAILABLE: { status: 422, module: 'catalog' },
  SLUG_TAKEN: { status: 409, module: 'catalog' },
  SKU_TAKEN: { status: 409, module: 'catalog' },
  VARIANT_ATTRIBUTES_DUPLICATE: { status: 409, module: 'catalog' },
  VARIANT_ATTRIBUTES_MISMATCH: { status: 422, module: 'catalog' },
  PRODUCT_LAST_VARIANT: { status: 409, module: 'catalog' },

  // inventory
  STOCK_VERSION_CONFLICT: { status: 409, module: 'inventory' },
  STOCK_BELOW_RESERVED: { status: 409, module: 'inventory' },
  STOCK_INSUFFICIENT: { status: 409, module: 'inventory' },

  // orders
  CART_EMPTY: { status: 422, module: 'orders' },
  ORDER_INVALID_TRANSITION: { status: 409, module: 'orders' },
  ORDER_NOT_PAYABLE: { status: 409, module: 'orders' },
  TRACKING_NUMBER_REQUIRED: { status: 422, module: 'orders' },
  REFUND_NOT_PENDING: { status: 409, module: 'orders' },

  // payments
  WEBHOOK_SIGNATURE_INVALID: { status: 401, module: 'payments' },
  PAYMENT_PROVIDER_UNAVAILABLE: { status: 503, module: 'payments' },

  // shipping
  SHIPPING_NOT_CONFIGURED: { status: 422, module: 'shipping' },
  SHIPPING_ZONE_NOT_COVERED: { status: 422, module: 'shipping' },
  SHIPPING_METHOD_UNAVAILABLE: { status: 422, module: 'shipping' },
  PICKUP_ONLY_PRODUCT: { status: 422, module: 'shipping' },

  // media
  MEDIA_TYPE_NOT_ALLOWED: { status: 415, module: 'media' },
  MEDIA_TOO_LARGE: { status: 413, module: 'media' },

  // settings
  SETTING_KEY_UNKNOWN: { status: 404, module: 'settings' },
} as const satisfies Record<string, { status: number; module: string }>;

export type ErrorCode = keyof typeof errorCatalog;

export const errorCodes = Object.keys(errorCatalog) as [ErrorCode, ...ErrorCode[]];

export const ErrorCode = z.enum(errorCodes);

/** Estado HTTP de cada `code`. */
export function errorHttpStatus(code: ErrorCode): number {
  return errorCatalog[code].status;
}

/**
 * Advertencias: viajan en `warnings` de una respuesta exitosa. No son errores ni `problem+json`.
 */
export const WarningCode = z.enum(['THERAPY_HEALTH_CLAIM_WARNING']);
export type WarningCode = z.infer<typeof WarningCode>;

export const Warning = z.discriminatedUnion('code', [
  z.object({
    code: z.literal('THERAPY_HEALTH_CLAIM_WARNING'),
    /** Las palabras encontradas en la descripción (R-THER-02). */
    words: z.array(z.string()).min(1),
  }),
]);
export type Warning = z.infer<typeof Warning>;
