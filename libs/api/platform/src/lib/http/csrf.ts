import { CSRF_COOKIE_NAME, CSRF_HEADER_NAME, endpoints } from '@estrella/contracts';
import {
  type CanActivate,
  Controller,
  type ExecutionContext,
  Injectable,
  Res,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import type { Request, Response } from 'express';
import { AppConfig } from '../config/config';
import { problem } from '../errors/api-problem';
import { cookieOptions } from './cookies';
import { Endpoint } from './endpoint';

/**
 * CSRF de doble envío (R-AUTH-06, D7 del 04). Los nombres son los del contrato
 * (`XSRF-TOKEN` y `X-XSRF-TOKEN`, los que Angular usa por defecto).
 */
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
export const CSRF_EXEMPT_METADATA = 'estrella:csrf-exempt';

/** Exime una ruta del CSRF. Solo para el webhook de Mercado Pago (07): no tiene cookies. */
export const CsrfExempt = () => SetMetadata(CSRF_EXEMPT_METADATA, true);

function sameToken(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

@Injectable()
export class CsrfGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    if (context.getType() !== 'http') return true;
    const request = context.switchToHttp().getRequest<Request>();
    if (SAFE_METHODS.has(request.method)) return true;
    const exempt = this.reflector.getAllAndOverride<boolean>(CSRF_EXEMPT_METADATA, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (exempt) return true;
    const cookie: unknown = request.cookies?.[CSRF_COOKIE_NAME];
    const header = request.get(CSRF_HEADER_NAME);
    if (typeof cookie !== 'string' || !cookie || !header || !sameToken(cookie, header)) {
      throw problem('CSRF_INVALID');
    }
    return true;
  }
}

/** Deja una cookie CSRF nueva, legible por el front (no HttpOnly). */
export function issueCsrfToken(response: Response, config: AppConfig): string {
  const token = randomBytes(32).toString('base64url');
  response.cookie(CSRF_COOKIE_NAME, token, cookieOptions(config, { httpOnly: false }));
  return token;
}

@Controller()
export class CsrfController {
  constructor(private readonly config: AppConfig) {}

  @Endpoint(endpoints.identity.csrf)
  csrf(@Res({ passthrough: true }) response: Response): void {
    issueCsrfToken(response, this.config);
  }
}
