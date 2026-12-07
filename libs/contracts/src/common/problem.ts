import { z } from 'zod';
import { OrderStatus } from './enums';
import { ErrorCode, errorCodes } from './errors';
import { Id } from './primitives';

/**
 * Cuerpo de error RFC 9457 (`application/problem+json`) con un `code` estable.
 *
 * - `type` es siempre `about:blank`: el `code` es el que discrimina (decisión del 03A).
 * - `title` y `detail` son para diagnóstico; el front muestra su propio mensaje por `code`.
 * - Los campos extra de cada `code` están tipados abajo.
 */
export const PROBLEM_CONTENT_TYPE = 'application/problem+json';

const problemBase = z.object({
  type: z.literal('about:blank'),
  title: z.string(),
  status: z.int().min(400).max(599),
  detail: z.string().optional(),
  instance: z.string().optional(),
});

const productRef = z.object({ productId: Id, name: z.string() });

/** Campos extra por `code`. Los `code` que no están acá no traen campos extra. */
export const problemExtras = {
  VALIDATION_FAILED: {
    /** Un elemento por campo inválido. `path` usa puntos: `items.0.quantity`. */
    errors: z.array(z.object({ path: z.string(), message: z.string() })).min(1),
  },
  RATE_LIMITED: { retryAfterSeconds: z.int().min(0) },
  CODE_INVALID: { attemptsLeft: z.int().min(0) },
  STOCK_VERSION_CONFLICT: {
    currentOnHand: z.int().min(0),
    currentReserved: z.int().min(0),
    currentVersion: z.int().min(0),
  },
  STOCK_BELOW_RESERVED: { reserved: z.int().min(0) },
  STOCK_INSUFFICIENT: {
    lines: z
      .array(
        z.object({ variantId: Id, requested: z.int().min(1), available: z.int().min(0) }),
      )
      .min(1),
  },
  PRODUCT_NOT_AVAILABLE: { products: z.array(productRef).min(1) },
  VARIANT_NOT_AVAILABLE: { variantIds: z.array(Id).min(1) },
  PICKUP_ONLY_PRODUCT: { products: z.array(productRef).min(1) },
  ORDER_INVALID_TRANSITION: { currentStatus: OrderStatus },
} satisfies Partial<Record<ErrorCode, z.ZodRawShape>>;

type ExtrasFor<C extends ErrorCode> = C extends keyof typeof problemExtras
  ? (typeof problemExtras)[C]
  : Record<never, never>;

function problemFor<C extends ErrorCode>(code: C) {
  const extras = (problemExtras as Partial<Record<ErrorCode, z.ZodRawShape>>)[code] ?? {};
  return problemBase.extend({ code: z.literal(code), ...extras }) as unknown as z.ZodObject<
    typeof problemBase.shape & { code: z.ZodLiteral<C> } & ExtrasFor<C>
  >;
}

type ProblemSchemas = { [C in ErrorCode]: ReturnType<typeof problemFor<C>> };

/** Esquema del `Problem` de cada `code`. */
export const problemSchemas = Object.fromEntries(
  errorCodes.map((code) => [code, problemFor(code)]),
) as ProblemSchemas;

/** Cualquier `Problem` del catálogo, discriminado por `code`. */
export const Problem = z.discriminatedUnion(
  'code',
  errorCodes.map((code) => problemSchemas[code]) as unknown as [
    ProblemSchemas[ErrorCode],
    ...ProblemSchemas[ErrorCode][],
  ],
);

export type ProblemOf<C extends ErrorCode> = z.infer<ProblemSchemas[C]>;
export type Problem = { [C in ErrorCode]: ProblemOf<C> }[ErrorCode];

/** Un `code` es del catálogo (para clientes que reciben algo inesperado). */
export function isErrorCode(value: unknown): value is ErrorCode {
  return ErrorCode.safeParse(value).success;
}
