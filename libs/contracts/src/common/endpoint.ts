import { z } from 'zod';
import type { ErrorCode } from './errors';

/** Todo el registro vive bajo este prefijo (ADR 0004). */
export const API_PREFIX = '/api/v1';

export const HttpMethod = z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']);
export type HttpMethod = z.infer<typeof HttpMethod>;

/** Quién puede llamar al endpoint. `customer` exige además la sesión de un cliente; `admin`, la de un admin. */
export const EndpointAuth = z.enum(['public', 'customer', 'admin']);
export type EndpointAuth = z.infer<typeof EndpointAuth>;

/** Cómo viaja el cuerpo del pedido. */
export type RequestBodyKind = 'json' | 'multipart';

/** Qué devuelve el endpoint cuando sale bien. */
export type ResponseKind = 'json' | 'csv' | 'empty';

export interface EndpointConfig {
  method: HttpMethod;
  /** Ruta relativa a `/api/v1`, sin barra inicial. Los parámetros van como `:nombre`. */
  path: string;
  /** Qué hace, en una línea y en español (sale en docs/contracts/v1.md). */
  summary: string;
  auth: EndpointAuth;
  params?: z.ZodObject;
  /** Query ya decodificada (ver `searchParamsToRecord`). */
  query?: z.ZodType;
  /** Headers obligatorios, en minúsculas. */
  headers?: z.ZodObject;
  body?: z.ZodType;
  bodyKind?: RequestBodyKind;
  /** Esquema de la respuesta JSON. `null` cuando no hay cuerpo JSON (`empty` o `csv`). */
  response: z.ZodType | null;
  responseKind?: ResponseKind;
  /** Estado HTTP de éxito. Por defecto: 200, o 204 si `responseKind` es `empty`. */
  successStatus?: number;
  /** Errores propios del endpoint. Los comunes los agrega `defineEndpoint` (ver `commonErrorsFor`). */
  errors: readonly ErrorCode[];
}

export type Endpoint<C extends EndpointConfig = EndpointConfig> = C & {
  readonly fullPath: string;
  readonly bodyKind: RequestBodyKind;
  readonly responseKind: ResponseKind;
  readonly successStatus: number;
  /** Errores propios más los comunes: todo lo que el endpoint puede devolver. */
  readonly allErrors: readonly ErrorCode[];
  /** Nombres de los parámetros de la ruta, en orden. */
  readonly pathParams: readonly string[];
};

const MUTATING: readonly HttpMethod[] = ['POST', 'PUT', 'PATCH', 'DELETE'];

/**
 * Errores que cualquier endpoint puede devolver según su forma:
 * - siempre `INTERNAL_ERROR`;
 * - `VALIDATION_FAILED` si recibe parámetros, query, headers o cuerpo;
 * - `UNAUTHENTICATED`, `SESSION_EXPIRED` y `FORBIDDEN` si exige sesión;
 * - `CSRF_INVALID` si modifica estado (R-AUTH-06).
 */
export function commonErrorsFor(config: EndpointConfig): ErrorCode[] {
  const codes: ErrorCode[] = [];
  if (config.params || config.query || config.headers || config.body)
    codes.push('VALIDATION_FAILED');
  if (config.auth !== 'public') codes.push('UNAUTHENTICATED', 'SESSION_EXPIRED', 'FORBIDDEN');
  if (MUTATING.includes(config.method)) codes.push('CSRF_INVALID');
  codes.push('INTERNAL_ERROR');
  return codes;
}

const PATH_PARAM = /:([A-Za-z][A-Za-z0-9]*)/g;

export function pathParamNames(path: string): string[] {
  return [...path.matchAll(PATH_PARAM)].map((match) => match[1] as string);
}

/** Define un endpoint del registro. El front genera su cliente con esto y el back valida con esto. */
export function defineEndpoint<const C extends EndpointConfig>(config: C): Endpoint<C> {
  const responseKind = config.responseKind ?? 'json';
  const pathParams = pathParamNames(config.path);
  const declared = Object.keys(config.params?.shape ?? {});
  if (
    pathParams.length !== declared.length ||
    pathParams.some((name) => !declared.includes(name))
  ) {
    throw new Error(
      `${config.method} ${config.path}: los parámetros de la ruta (${pathParams.join(', ')}) no coinciden con params (${declared.join(', ')})`,
    );
  }
  if ((responseKind === 'json') !== (config.response !== null)) {
    throw new Error(
      `${config.method} ${config.path}: response debe ser un esquema solo si responseKind es json`,
    );
  }
  const allErrors = [...new Set<ErrorCode>([...commonErrorsFor(config), ...config.errors])];
  return Object.freeze({
    ...config,
    fullPath: `${API_PREFIX}/${config.path}`,
    bodyKind: config.bodyKind ?? 'json',
    responseKind,
    successStatus: config.successStatus ?? (responseKind === 'empty' ? 204 : 200),
    allErrors,
    pathParams,
  });
}

/** Arma la ruta completa reemplazando los `:parametros` (codificados). */
export function buildPath(
  endpoint: Pick<Endpoint, 'fullPath'>,
  params: Record<string, string> = {},
): string {
  return endpoint.fullPath.replace(PATH_PARAM, (_, name: string) => {
    const value = params[name];
    if (value === undefined) throw new Error(`Falta el parámetro de ruta :${name}`);
    return encodeURIComponent(value);
  });
}

/** Tipos que derivan de un endpoint, para el cliente del front y los controladores del back. */
type OutputOf<T> = T extends z.ZodType ? z.output<T> : undefined;
type InputOf<T> = T extends z.ZodType ? z.input<T> : undefined;

export type EndpointParams<E extends EndpointConfig> = OutputOf<E['params']>;
export type EndpointQuery<E extends EndpointConfig> = OutputOf<E['query']>;
export type EndpointBody<E extends EndpointConfig> = OutputOf<E['body']>;
/** Lo que manda el cliente (antes de defaults y transformaciones). */
export type EndpointBodyInput<E extends EndpointConfig> = InputOf<E['body']>;
export type EndpointResponse<E extends EndpointConfig> = E['response'] extends z.ZodType
  ? z.output<E['response']>
  : void;

/**
 * Convierte la query de una URL en el objeto que validan los esquemas `query`:
 * las claves de `multi` quedan como arrays; el resto toma el primer valor.
 */
export function searchParamsToRecord(
  params: URLSearchParams,
  multi: readonly string[] = [],
): Record<string, string | string[]> {
  const record: Record<string, string | string[]> = {};
  for (const key of new Set(params.keys())) {
    record[key] = multi.includes(key) ? params.getAll(key) : (params.get(key) as string);
  }
  return record;
}
