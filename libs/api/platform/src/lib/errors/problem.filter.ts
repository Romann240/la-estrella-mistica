import { PROBLEM_CONTENT_TYPE, type ErrorCode } from '@estrella/contracts';
import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import { ZodError } from 'zod';
import { ApiProblem, problemTitle } from './api-problem';

/** Convierte un `ZodError` de entrada en la lista de `errors` de `VALIDATION_FAILED`. */
export function validationErrors(error: ZodError): { path: string; message: string }[] {
  return error.issues.map((issue) => ({
    path: issue.path.map(String).join('.') || '(raíz)',
    message: issue.message,
  }));
}

/** Estados de Nest (rutas inexistentes, cuerpos mal formados) que se traducen a un `code`. */
function codeForHttpStatus(status: number): ErrorCode | null {
  if (status === 404 || status === 405) return 'NOT_FOUND';
  if (status === 400 || status === 413 || status === 415) return 'VALIDATION_FAILED';
  return null;
}

/**
 * Filtro global (D3 del 04): toda respuesta de error es `application/problem+json` con un
 * `code` del catálogo. Lo no previsto es 500 `INTERNAL_ERROR`, sin stack hacia afuera (se loguea).
 */
@Catch()
export class ProblemFilter implements ExceptionFilter {
  private readonly logger = new Logger('ProblemFilter');

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    const { status, body } = this.toProblem(exception);
    if (status >= 500)
      this.logger.error(exception instanceof Error ? exception.stack : String(exception));
    response.status(status).type(PROBLEM_CONTENT_TYPE).send(JSON.stringify(body));
  }

  toProblem(exception: unknown): { status: number; body: Record<string, unknown> } {
    if (exception instanceof ApiProblem) {
      return this.build(exception.code, exception.status, exception.extras, exception.detail);
    }
    if (exception instanceof ZodError) {
      return this.build('VALIDATION_FAILED', 400, { errors: validationErrors(exception) });
    }
    if (exception instanceof HttpException) {
      const code = codeForHttpStatus(exception.getStatus());
      if (code === 'VALIDATION_FAILED') {
        return this.build(code, 400, {
          errors: [{ path: '(cuerpo)', message: exception.message }],
        });
      }
      if (code) return this.build(code, 404);
    }
    return this.build('INTERNAL_ERROR', 500);
  }

  private build(
    code: ErrorCode,
    status: number,
    extras: Record<string, unknown> = {},
    detail?: string,
  ) {
    return {
      status,
      body: {
        type: 'about:blank',
        title: problemTitle(status),
        status,
        code,
        ...(detail && detail !== code ? { detail } : {}),
        ...extras,
      },
    };
  }
}
