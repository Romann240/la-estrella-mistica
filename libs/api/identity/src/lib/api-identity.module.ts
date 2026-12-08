import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AccountsService } from './accounts.service';
import { AdminAuthController } from './admin-auth.controller';
import { AdminAuthService } from './admin-auth.service';
import { AdminChallengeSigner } from './admin-challenge';
import { AuthGuard, VerifiedCustomerGuard } from './auth.guard';
import { CodesService } from './codes.service';
import { PasswordHasher } from './password-hasher';
import { RateLimiter } from './rate-limiter.service';
import { SessionsService } from './sessions.service';
import { TotpService } from './totp.service';

/**
 * Módulo identity (ADR 0007): credenciales, sesiones, códigos, límites de intentos, el acceso
 * del admin y el guard global de sesión. Los flujos del cliente (`auth/customer/*` y `me`)
 * están en customers, que usa esta API pública.
 */
@Module({
  controllers: [AdminAuthController],
  providers: [
    AccountsService,
    SessionsService,
    CodesService,
    RateLimiter,
    PasswordHasher,
    TotpService,
    AdminChallengeSigner,
    AdminAuthService,
    VerifiedCustomerGuard,
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
  exports: [
    AccountsService,
    SessionsService,
    CodesService,
    RateLimiter,
    PasswordHasher,
    VerifiedCustomerGuard,
    AdminAuthService,
  ],
})
export class ApiIdentityModule {}
