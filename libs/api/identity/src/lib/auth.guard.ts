import {
  ADMIN_SESSION_COOKIE,
  AppConfig,
  cookieOptions,
  CUSTOMER_SESSION_COOKIE,
  endpointOf,
  problem,
} from '@estrella/api/platform';
import type { AccountKind } from '@estrella/contracts';
import {
  type CanActivate,
  createParamDecorator,
  type ExecutionContext,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';
import { AccountsService } from './accounts.service';
import { SessionsService, sessionDurationMs } from './sessions.service';

/** Quién hizo el pedido (lo deja el guard en el request). */
export interface AuthContext {
  kind: AccountKind;
  accountId: string;
  sessionId: string;
  email: string;
  emailVerified: boolean;
}

export type AuthenticatedRequest = Request & { auth?: AuthContext };

export const SESSION_COOKIE: Record<AccountKind, string> = {
  customer: CUSTOMER_SESSION_COOKIE,
  admin: ADMIN_SESSION_COOKIE,
};

/** `handler(@CurrentAuth() auth: AuthContext)`. */
export const CurrentAuth = createParamDecorator(
  (_data: unknown, context: ExecutionContext) =>
    context.switchToHttp().getRequest<AuthenticatedRequest>().auth,
);

/**
 * Guard global (R-AUTH-06, ADR 0007): exige la sesión que pide el contrato de cada endpoint
 * (`auth: 'customer'` o `'admin'`). Sin cookie: `UNAUTHENTICATED`. Con una cookie que ya no
 * vale: `SESSION_EXPIRED` y se borra. La sesión del cliente se desliza en cada uso.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionsService,
    private readonly accounts: AccountsService,
    private readonly config: AppConfig,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http') return true;
    const endpoint = endpointOf(this.reflector, context);
    if (!endpoint || endpoint.auth === 'public') return true;
    const kind = endpoint.auth;
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const response = context.switchToHttp().getResponse<Response>();
    const cookieName = SESSION_COOKIE[kind];
    const token: unknown = request.cookies?.[cookieName];
    if (typeof token !== 'string' || !token) throw problem('UNAUTHENTICATED');

    const session = await this.sessions.resolve(token, kind);
    const account = session ? await this.accounts.findById(session.accountId) : null;
    if (!session || !account || account.deletedAt || account.disabledAt) {
      response.clearCookie(cookieName, cookieOptions(this.config));
      throw problem('SESSION_EXPIRED');
    }
    if (kind === 'customer') {
      // R-AUTH-03: la cookie también se desliza.
      response.cookie(
        cookieName,
        token,
        cookieOptions(this.config, { maxAgeMs: sessionDurationMs('customer') }),
      );
    }
    request.auth = {
      kind,
      accountId: account.id,
      sessionId: session.sessionId,
      email: account.email,
      emailVerified: account.emailVerifiedAt !== null,
    };
    return true;
  }
}

/**
 * Para comprar hace falta el email verificado (R-ORDER-04, R-CUST-01). Va después del guard
 * global: `@UseGuards(VerifiedCustomerGuard)` (lo usa el 06 en `POST orders`).
 */
@Injectable()
export class VerifiedCustomerGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const auth = context.switchToHttp().getRequest<AuthenticatedRequest>().auth;
    if (!auth || auth.kind !== 'customer') throw problem('UNAUTHENTICATED');
    if (!auth.emailVerified) throw problem('EMAIL_NOT_VERIFIED');
    return true;
  }
}
