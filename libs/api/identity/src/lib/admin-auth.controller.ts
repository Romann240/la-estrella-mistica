import {
  ADMIN_CHALLENGE_COOKIE,
  ADMIN_SESSION_COOKIE,
  AppConfig,
  cookieOptions,
  Endpoint,
  type EndpointInput,
  Input,
} from '@estrella/api/platform';
import { endpoints } from '@estrella/contracts';
import { Controller, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { AdminAuthService, type RequestMeta } from './admin-auth.service';
import { AdminChallengeSigner } from './admin-challenge';
import { type AuthContext, CurrentAuth } from './auth.guard';
import { SessionsService } from './sessions.service';

const ep = endpoints.adminAuth;

export function requestMeta(request: Request): RequestMeta {
  return { ip: request.ip ?? null, userAgent: request.get('user-agent') ?? null };
}

@Controller()
export class AdminAuthController {
  constructor(
    private readonly auth: AdminAuthService,
    private readonly challenges: AdminChallengeSigner,
    private readonly sessions: SessionsService,
    private readonly config: AppConfig,
  ) {}

  private openSession(response: Response, session: { token: string; expiresAt: Date }): void {
    response.clearCookie(ADMIN_CHALLENGE_COOKIE, cookieOptions(this.config));
    // R-AUTH-05: 12 horas absolutas.
    response.cookie(
      ADMIN_SESSION_COOKIE,
      session.token,
      cookieOptions(this.config, { maxAgeMs: session.expiresAt.getTime() - Date.now() }),
    );
  }

  @Endpoint(ep.requestCode)
  async requestCode(
    @Input() input: EndpointInput<typeof ep.requestCode>,
    @Req() request: Request,
  ): Promise<void> {
    await this.auth.requestCode(input.body.email, requestMeta(request));
  }

  @Endpoint(ep.verifyCode)
  async verifyCode(
    @Input() input: EndpointInput<typeof ep.verifyCode>,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const { accountId, next } = await this.auth.verifyCode(
      input.body.email,
      input.body.code,
      requestMeta(request),
    );
    const challenge = this.challenges.create({ accountId, step: next });
    response.cookie(
      ADMIN_CHALLENGE_COOKIE,
      challenge.value,
      cookieOptions(this.config, { maxAgeMs: challenge.maxAgeMs }),
    );
    return { next };
  }

  @Endpoint(ep.totpSetup)
  totpSetup(@Req() request: Request) {
    return this.auth.totpSetup(this.challenges.read(request.cookies?.[ADMIN_CHALLENGE_COOKIE]));
  }

  @Endpoint(ep.totpConfirm)
  async totpConfirm(
    @Input() input: EndpointInput<typeof ep.totpConfirm>,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const challenge = this.challenges.read(request.cookies?.[ADMIN_CHALLENGE_COOKIE]);
    const { result, session } = await this.auth.totpConfirm(
      challenge,
      input.body.code,
      requestMeta(request),
    );
    this.openSession(response, session);
    return result;
  }

  @Endpoint(ep.totpVerify)
  async totpVerify(
    @Input() input: EndpointInput<typeof ep.totpVerify>,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const challenge = this.challenges.read(request.cookies?.[ADMIN_CHALLENGE_COOKIE]);
    const { me, session } = await this.auth.totpVerify(
      challenge,
      input.body.code,
      requestMeta(request),
    );
    this.openSession(response, session);
    return me;
  }

  @Endpoint(ep.recovery)
  async recovery(
    @Input() input: EndpointInput<typeof ep.recovery>,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const challenge = this.challenges.read(request.cookies?.[ADMIN_CHALLENGE_COOKIE]);
    const { me, session } = await this.auth.recovery(
      challenge,
      input.body.code,
      requestMeta(request),
    );
    this.openSession(response, session);
    return me;
  }

  @Endpoint(ep.logout)
  async logout(
    @CurrentAuth() auth: AuthContext,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await this.sessions.revoke(auth.sessionId);
    response.clearCookie(ADMIN_SESSION_COOKIE, cookieOptions(this.config));
  }

  @Endpoint(ep.me)
  me(@CurrentAuth() auth: AuthContext) {
    return this.auth.me(auth.accountId);
  }
}
