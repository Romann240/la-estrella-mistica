import {
  type AuthContext,
  CurrentAuth,
  requestMeta,
  sessionDurationMs,
  SessionsService,
} from '@estrella/api/identity';
import {
  AppConfig,
  cookieOptions,
  CUSTOMER_SESSION_COOKIE,
  Endpoint,
  type EndpointInput,
  Input,
} from '@estrella/api/platform';
import { endpoints } from '@estrella/contracts';
import { Controller, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { CustomerAuthService, type OpenedSession } from './customer-auth.service';
import { CustomersService } from './customers.service';

const auth = endpoints.identity;
const me = endpoints.customers;

/** `auth/customer/*` (contrato del grupo identity, implementado acá porque responde `Me`). */
@Controller()
export class CustomerAuthController {
  constructor(
    private readonly service: CustomerAuthService,
    private readonly sessions: SessionsService,
    private readonly config: AppConfig,
  ) {}

  private open(response: Response, opened: OpenedSession) {
    response.cookie(
      CUSTOMER_SESSION_COOKIE,
      opened.session.token,
      cookieOptions(this.config, { maxAgeMs: sessionDurationMs('customer') }),
    );
    return opened.me;
  }

  @Endpoint(auth.register)
  async register(
    @Input() input: EndpointInput<typeof auth.register>,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    return this.open(response, await this.service.register(input.body, requestMeta(request)));
  }

  @Endpoint(auth.verifyEmail)
  verifyEmail(
    @Input() input: EndpointInput<typeof auth.verifyEmail>,
    @CurrentAuth() current: AuthContext,
    @Req() request: Request,
  ) {
    return this.service.verifyEmail(current.accountId, input.body.code, requestMeta(request));
  }

  @Endpoint(auth.resendCode)
  resendCode(@CurrentAuth() current: AuthContext): Promise<void> {
    return this.service.resendCode(current.accountId);
  }

  @Endpoint(auth.login)
  async login(
    @Input() input: EndpointInput<typeof auth.login>,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    return this.open(
      response,
      await this.service.login(input.body.email, input.body.password, requestMeta(request)),
    );
  }

  @Endpoint(auth.logout)
  async logout(
    @CurrentAuth() current: AuthContext,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await this.sessions.revoke(current.sessionId);
    response.clearCookie(CUSTOMER_SESSION_COOKIE, cookieOptions(this.config));
  }

  @Endpoint(auth.forgotPassword)
  forgotPassword(
    @Input() input: EndpointInput<typeof auth.forgotPassword>,
    @Req() request: Request,
  ): Promise<void> {
    return this.service.forgotPassword(input.body.email, requestMeta(request));
  }

  @Endpoint(auth.resetPassword)
  async resetPassword(
    @Input() input: EndpointInput<typeof auth.resetPassword>,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await this.service.resetPassword(
      input.body.email,
      input.body.code,
      input.body.password,
      requestMeta(request),
    );
    response.clearCookie(CUSTOMER_SESSION_COOKIE, cookieOptions(this.config));
  }
}

/** La cuenta del cliente: perfil, direcciones y baja (D13 del 04). Los favoritos llegan en el 05. */
@Controller()
export class MeController {
  constructor(
    private readonly customers: CustomersService,
    private readonly config: AppConfig,
  ) {}

  @Endpoint(me.getMe)
  getMe(@CurrentAuth() current: AuthContext) {
    return this.customers.me(current.accountId);
  }

  @Endpoint(me.updateMe)
  updateMe(@CurrentAuth() current: AuthContext, @Input() input: EndpointInput<typeof me.updateMe>) {
    return this.customers.updateMe(current.accountId, input.body);
  }

  @Endpoint(me.deleteMe)
  async deleteMe(
    @CurrentAuth() current: AuthContext,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await this.customers.deleteAccount(current.accountId);
    response.clearCookie(CUSTOMER_SESSION_COOKIE, cookieOptions(this.config));
  }

  @Endpoint(me.listAddresses)
  listAddresses(@CurrentAuth() current: AuthContext) {
    return this.customers.listAddresses(current.accountId);
  }

  @Endpoint(me.createAddress)
  createAddress(
    @CurrentAuth() current: AuthContext,
    @Input() input: EndpointInput<typeof me.createAddress>,
  ) {
    return this.customers.createAddress(current.accountId, input.body);
  }

  @Endpoint(me.updateAddress)
  updateAddress(
    @CurrentAuth() current: AuthContext,
    @Input() input: EndpointInput<typeof me.updateAddress>,
  ) {
    return this.customers.updateAddress(current.accountId, input.params.id, input.body);
  }

  @Endpoint(me.deleteAddress)
  deleteAddress(
    @CurrentAuth() current: AuthContext,
    @Input() input: EndpointInput<typeof me.deleteAddress>,
  ): Promise<void> {
    return this.customers.deleteAddress(current.accountId, input.params.id);
  }
}
