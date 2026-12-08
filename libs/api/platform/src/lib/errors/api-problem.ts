import { type ErrorCode, errorHttpStatus, type ProblemOf } from '@estrella/contracts';

/** Campos extra que exige el `code` (los de `problemSchemas`). */
type ExtrasOf<C extends ErrorCode> = Omit<
  ProblemOf<C>,
  'type' | 'title' | 'status' | 'code' | 'detail' | 'instance'
>;

type ExtrasArg<C extends ErrorCode> = keyof ExtrasOf<C> extends never
  ? [extras?: undefined]
  : [extras: ExtrasOf<C>];

/**
 * Error de dominio con un `code` del catálogo (ADR 0008). El filtro global lo convierte en
 * `application/problem+json` con el estado HTTP del catálogo.
 */
export class ApiProblem<C extends ErrorCode = ErrorCode> extends Error {
  readonly status: number;
  readonly extras: Record<string, unknown>;

  constructor(
    readonly code: C,
    extras?: Record<string, unknown>,
    readonly detail?: string,
  ) {
    super(detail ?? code);
    this.name = 'ApiProblem';
    this.status = errorHttpStatus(code);
    this.extras = extras ?? {};
  }
}

/** `throw problem('STOCK_VERSION_CONFLICT', { currentOnHand, currentReserved, currentVersion })`. */
export function problem<C extends ErrorCode>(code: C, ...[extras]: ExtrasArg<C>): ApiProblem<C> {
  return new ApiProblem(code, extras as Record<string, unknown> | undefined);
}

/** Título corto por estado (para diagnóstico: el front muestra su propio mensaje por `code`). */
const TITLES: Record<number, string> = {
  400: 'Solicitud inválida',
  401: 'No autenticado',
  403: 'No permitido',
  404: 'No encontrado',
  409: 'Conflicto',
  413: 'Archivo demasiado grande',
  415: 'Tipo de archivo no permitido',
  422: 'No se pudo procesar',
  429: 'Demasiados intentos',
  500: 'Error interno',
  503: 'Servicio no disponible',
};

export function problemTitle(status: number): string {
  return TITLES[status] ?? 'Error';
}
