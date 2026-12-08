import { AppConfig, Clock } from '@estrella/api/platform';
import { Injectable } from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { ADMIN_CHALLENGE_MINUTES } from './limits';

export type ChallengeStep = 'totp_setup' | 'second_factor';

export interface Challenge {
  accountId: string;
  step: ChallengeStep;
}

/**
 * Paso intermedio del ingreso del admin (decisión del 04): después del código por email,
 * una cookie HttpOnly firmada con HMAC dice qué cuenta sigue y en qué paso, por 10 minutos.
 */
@Injectable()
export class AdminChallengeSigner {
  constructor(
    private readonly config: AppConfig,
    private readonly clock: Clock,
  ) {}

  private sign(payload: string): string {
    return createHmac('sha256', this.config.values.AUTH_SECRET)
      .update(`admin-challenge.${payload}`)
      .digest('base64url');
  }

  create(challenge: Challenge): { value: string; maxAgeMs: number } {
    const maxAgeMs = ADMIN_CHALLENGE_MINUTES * 60_000;
    const payload = Buffer.from(
      JSON.stringify({
        a: challenge.accountId,
        s: challenge.step,
        e: this.clock.now().getTime() + maxAgeMs,
      }),
    ).toString('base64url');
    return { value: `${payload}.${this.sign(payload)}`, maxAgeMs };
  }

  /** El desafío si la firma es válida y no venció; si no, null. */
  read(value: unknown): Challenge | null {
    if (typeof value !== 'string') return null;
    const [payload, signature] = value.split('.');
    if (!payload || !signature) return null;
    const expected = Buffer.from(this.sign(payload));
    const received = Buffer.from(signature);
    if (expected.length !== received.length || !timingSafeEqual(expected, received)) return null;
    try {
      const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
        a: string;
        s: ChallengeStep;
        e: number;
      };
      if (data.e <= this.clock.now().getTime()) return null;
      return { accountId: data.a, step: data.s };
    } catch {
      return null;
    }
  }
}
