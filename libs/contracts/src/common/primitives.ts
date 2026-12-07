import { z } from 'zod';

/** Identificador uuid (v7, generado por Postgres). */
export const Id = z.uuid();
export type Id = z.infer<typeof Id>;

/**
 * Monto en centavos, precio final con impuestos (D3 del 01).
 * En la base es `bigint`; en JSON viaja como `number` entero, seguro hasta 2^53 - 1.
 */
export const Cents = z.int().min(0).max(Number.MAX_SAFE_INTEGER);
export type Cents = z.infer<typeof Cents>;

/** Código del pedido para mostrar: `EM-` + 6 caracteres Crockford base32 (R-ORDER-11). */
export const ORDER_CODE_PATTERN = /^EM-[0-9A-HJKMNP-TV-Z]{6}$/;
export const OrderCode = z.string().regex(ORDER_CODE_PATTERN);
export type OrderCode = z.infer<typeof OrderCode>;

/** Token del link público de seguimiento: 128 bits en base64url, 22 caracteres (R-ORDER-11). */
export const TrackingToken = z.string().regex(/^[A-Za-z0-9_-]{22}$/);
export type TrackingToken = z.infer<typeof TrackingToken>;

/** Slug para URLs: minúsculas, dígitos y guiones. */
export const Slug = z
  .string()
  .max(120)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
export type Slug = z.infer<typeof Slug>;

/** Fecha y hora ISO 8601 con zona (`timestamptz` en UTC). Se muestra en America/Argentina/Buenos_Aires. */
export const IsoDateTime = z.iso.datetime({ offset: true });
export type IsoDateTime = z.infer<typeof IsoDateTime>;

/** Fecha sin hora (`YYYY-MM-DD`), para filtros por rango. */
export const IsoDate = z.iso.date();
export type IsoDate = z.infer<typeof IsoDate>;

export const Email = z.email().max(254);
export type Email = z.infer<typeof Email>;

/** Teléfono en formato libre; el servidor solo controla los caracteres y el largo. */
export const Phone = z
  .string()
  .trim()
  .regex(/^\+?[0-9 ()-]{6,30}$/);
export type Phone = z.infer<typeof Phone>;

/** Texto corto obligatorio (nombres, títulos). */
export const ShortText = z.string().trim().min(1).max(200);

/** Texto largo (descripciones, notas). */
export const LongText = z.string().trim().max(10_000);

/** Nota obligatoria (cancelación del admin, reembolso). */
export const RequiredNote = z.string().trim().min(1).max(2_000);

/** Cantidad de unidades de una línea. El tope es una guarda técnica, no una regla de negocio. */
export const Quantity = z.int().min(1).max(999);
export type Quantity = z.infer<typeof Quantity>;

/** Código de un solo uso: 6 dígitos (R-AUTH-02). */
export const OneTimeCode = z.string().regex(/^\d{6}$/);

/** Código TOTP de la app autenticadora: 6 dígitos. */
export const TotpCode = z.string().regex(/^\d{6}$/);

/** Contraseña del cliente: al menos 8 caracteres (R-AUTH-01). El tope evita abusos con argon2id. */
export const Password = z.string().min(8).max(128);

/**
 * Provincias argentinas con su código ISO 3166-2:AR. En la Fase 1, la zona de envío es la provincia.
 */
export const provinces = {
  'AR-A': 'Salta',
  'AR-B': 'Buenos Aires',
  'AR-C': 'Ciudad Autónoma de Buenos Aires',
  'AR-D': 'San Luis',
  'AR-E': 'Entre Ríos',
  'AR-F': 'La Rioja',
  'AR-G': 'Santiago del Estero',
  'AR-H': 'Chaco',
  'AR-J': 'San Juan',
  'AR-K': 'Catamarca',
  'AR-L': 'La Pampa',
  'AR-M': 'Mendoza',
  'AR-N': 'Misiones',
  'AR-P': 'Formosa',
  'AR-Q': 'Neuquén',
  'AR-R': 'Río Negro',
  'AR-S': 'Santa Fe',
  'AR-T': 'Tucumán',
  'AR-U': 'Chubut',
  'AR-V': 'Tierra del Fuego',
  'AR-W': 'Corrientes',
  'AR-X': 'Córdoba',
  'AR-Y': 'Jujuy',
  'AR-Z': 'Santa Cruz',
} as const;

export const ProvinceCode = z.enum(Object.keys(provinces) as [keyof typeof provinces]);
export type ProvinceCode = z.infer<typeof ProvinceCode>;
