import { z } from 'zod';
import { searchParamsToRecord } from './endpoint';
import { Cents, Id, IsoDate, Slug } from './primitives';

/**
 * Serializadores de filtros para la URL (D6 del 03A, R-CAT-09).
 *
 * Cada campo declara su nombre en la URL (en español), cómo se valida y cómo se escribe.
 * `parse` y `serialize` salen de la misma definición, así la URL del front y la query de
 * la API no pueden divergir. El back valida con `schema` (estricto); el front lee la URL
 * con `parseLenient`, que descarta solo los campos inválidos.
 */
export interface QueryField<T> {
  /** Nombre del parámetro en la URL. */
  readonly param: string;
  /** Se repite en la URL (`?intencion=a&intencion=b`). */
  readonly multi: boolean;
  /** Valida el valor crudo de la URL (string, array o `undefined`) y lo convierte. */
  readonly decode: z.ZodType<T>;
  /** Escribe un valor presente. Un array vacío no escribe nada. */
  encode(value: Exclude<T, undefined>): string | string[];
  /** Valor cuando el parámetro falta. No se escribe en la URL. */
  readonly defaultValue?: T;
}

type ValueOf<F> = F extends QueryField<infer T> ? T : never;
export type QueryValue<F extends Record<string, QueryField<unknown>>> = {
  [K in keyof F]: ValueOf<F[K]>;
};
/** Lo que recibe `serialize`: los campos con default se pueden omitir. */
export type QueryInput<F extends Record<string, QueryField<unknown>>> = Partial<QueryValue<F>>;

const firstValue = (raw: unknown) => (Array.isArray(raw) ? raw[0] : raw);
const asArray = (raw: unknown) =>
  raw === undefined ? undefined : Array.isArray(raw) ? raw : [raw];

function sameValue(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function defineQueryCodec<const F extends Record<string, QueryField<unknown>>>(fields: F) {
  type Value = QueryValue<F>;
  const entries = Object.entries(fields) as [keyof F & string, QueryField<unknown>][];
  const multi = entries.filter(([, field]) => field.multi).map(([, field]) => field.param);

  const params = new Set<string>();
  for (const [, field] of entries) {
    if (params.has(field.param)) throw new Error(`Parámetro repetido en la query: ${field.param}`);
    params.add(field.param);
  }

  const rename = (raw: Record<string, unknown>) =>
    Object.fromEntries(entries.map(([key, field]) => [key, raw[field.param]])) as Value;

  /** Esquema estricto sobre la query decodificada (`searchParamsToRecord`). Es el `query` del registro. */
  const schema = z
    .object(Object.fromEntries(entries.map(([, field]) => [field.param, field.decode])))
    .transform(rename);

  const toRecord = (params: URLSearchParams | Record<string, unknown>) =>
    params instanceof URLSearchParams ? searchParamsToRecord(params, multi) : params;

  return {
    fields,
    multi,
    schema,
    /** Estricto: un valor inválido lanza un `ZodError`. */
    parse(params: URLSearchParams | Record<string, unknown>): Value {
      return schema.parse(toRecord(params));
    },
    safeParse(params: URLSearchParams | Record<string, unknown>) {
      return schema.safeParse(toRecord(params));
    },
    /** Tolerante: cada campo inválido toma su valor por defecto (para leer la URL del navegador). */
    parseLenient(params: URLSearchParams | Record<string, unknown>): Value {
      const raw = toRecord(params);
      return Object.fromEntries(
        entries.map(([key, field]) => {
          const result = field.decode.safeParse(raw[field.param]);
          return [key, result.success ? result.data : field.decode.parse(undefined)];
        }),
      ) as Value;
    },
    /** Escribe los filtros en la URL, en orden fijo y sin los valores por defecto. */
    serialize(value: QueryInput<F>): URLSearchParams {
      const search = new URLSearchParams();
      for (const [key, field] of entries) {
        const current = value[key];
        if (current === undefined) continue;
        if (field.defaultValue !== undefined && sameValue(current, field.defaultValue)) continue;
        const encoded = field.encode(current as never);
        for (const item of Array.isArray(encoded) ? encoded : [encoded])
          search.append(field.param, item);
      }
      return search;
    },
  };
}

export type QueryCodec<F extends Record<string, QueryField<unknown>>> = ReturnType<
  typeof defineQueryCodec<F>
>;

// --- Campos reutilizables -------------------------------------------------------------

function single<T>(
  param: string,
  base: z.ZodType<T>,
  encode: (value: T) => string,
): QueryField<T | undefined> {
  return { param, multi: false, decode: z.preprocess(firstValue, base.optional()), encode };
}

/** Texto libre (`q`). */
export function textParam(param: string, max = 100): QueryField<string | undefined> {
  return single(param, z.string().trim().min(1).max(max), (value) => value);
}

export function slugParam(param: string): QueryField<string | undefined> {
  return single(param, Slug, (value) => value);
}

export function idParam(param: string): QueryField<string | undefined> {
  return single(param, Id, (value) => value);
}

export function dateParam(param: string): QueryField<string | undefined> {
  return single(param, IsoDate, (value) => value);
}

/** Lista de slugs repetidos. Siempre es un array (vacío si falta). */
export function slugListParam(param: string): QueryField<string[]> {
  return {
    param,
    multi: true,
    decode: z.preprocess(asArray, z.array(Slug).max(20).default([])),
    encode: (value) => value,
    defaultValue: [],
  };
}

/** Valor de un enum, escrito tal cual (para el panel: `estado=pending_payment`). */
export function enumParam<const V extends string>(
  param: string,
  values: readonly V[],
): QueryField<V | undefined> {
  return single(
    param,
    z.enum(values as unknown as [V, ...V[]]) as unknown as z.ZodType<V>,
    (value) => value,
  );
}

/**
 * Enum con nombres en español en la URL: `{ featured: 'destacados' }` escribe `orden=destacados`
 * y devuelve `featured`.
 */
export function mappedEnumParam<const M extends Record<string, string>>(
  param: string,
  map: M,
  defaultValue: keyof M & string,
): QueryField<keyof M & string>;
export function mappedEnumParam<const M extends Record<string, string>>(
  param: string,
  map: M,
): QueryField<(keyof M & string) | undefined>;
export function mappedEnumParam<const M extends Record<string, string>>(
  param: string,
  map: M,
  defaultValue?: keyof M & string,
): QueryField<keyof M & string> | QueryField<(keyof M & string) | undefined> {
  type Key = keyof M & string;
  const reverse = new Map(Object.entries(map).map(([key, url]) => [url, key as Key]));
  const urlValues = Object.values(map) as [string, ...string[]];
  const base = z.enum(urlValues).transform((url): Key => reverse.get(url) as Key);
  const decode: z.ZodType<Key | undefined> =
    defaultValue === undefined
      ? z.preprocess(firstValue, base.optional())
      : z.preprocess(firstValue, base.default(defaultValue as never));
  return {
    param,
    multi: false,
    decode,
    encode: (value: Key) => map[value] as string,
    defaultValue,
  };
}

/** Precio en pesos enteros en la URL (`precioMin=5000`) y en centavos en el objeto. */
export function pesosParam(param: string): QueryField<number | undefined> {
  return single(
    param,
    z
      .string()
      .regex(/^\d{1,13}$/)
      .transform((pesos) => Number(pesos) * 100)
      .pipe(Cents),
    (cents) => {
      if (cents % 100 !== 0)
        throw new Error(`${param}: el filtro de precio va en pesos enteros (${cents} centavos)`);
      return String(cents / 100);
    },
  );
}

/** Bandera que vale `true` cuando el parámetro tiene `urlValue` (`stock=disponible`). */
export function flagParam(param: string, urlValue: string): QueryField<boolean> {
  return {
    param,
    multi: false,
    decode: z.preprocess(
      firstValue,
      z
        .literal(urlValue)
        .optional()
        .transform((value) => value !== undefined),
    ),
    encode: () => urlValue,
    defaultValue: false,
  };
}

/** Página (`pagina`), desde 1. */
export function pageParam(param = 'pagina'): QueryField<number> {
  return {
    param,
    multi: false,
    decode: z.preprocess(
      firstValue,
      z
        .string()
        .regex(/^[1-9]\d{0,4}$/)
        .transform(Number)
        .default(1),
    ),
    encode: (value) => String(value),
    defaultValue: 1,
  };
}

/** Filtro por atributo libre (`atributo=Aroma:Lavanda`), repetible. */
export interface AttributeFilter {
  axis: string;
  value: string;
}

export function attributeListParam(param: string): QueryField<AttributeFilter[]> {
  const item = z
    .string()
    .max(120)
    .regex(/^[^:]+:.+$/)
    .transform((raw) => {
      const index = raw.indexOf(':');
      return { axis: raw.slice(0, index), value: raw.slice(index + 1) };
    });
  return {
    param,
    multi: true,
    decode: z.preprocess(asArray, z.array(item).max(20).default([])),
    encode: (value) => value.map(({ axis, value: v }) => `${axis}:${v}`),
    defaultValue: [],
  };
}
