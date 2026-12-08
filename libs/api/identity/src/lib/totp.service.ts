import { AppConfig, Clock } from '@estrella/api/platform';
import { Injectable } from '@nestjs/common';
import { Secret, TOTP } from 'otpauth';
import { decryptSecret, encryptSecret } from './crypto';

const ISSUER = 'La Estrella Mística';

/** TOTP del admin (R-AUTH-04): RFC 6238, SHA-1, 6 dígitos y 30 segundos (lo que esperan las apps). */
@Injectable()
export class TotpService {
  constructor(
    private readonly config: AppConfig,
    private readonly clock: Clock,
  ) {}

  private totp(email: string, secretBase32: string): TOTP {
    return new TOTP({
      issuer: ISSUER,
      label: email,
      algorithm: 'SHA1',
      digits: 6,
      period: 30,
      secret: Secret.fromBase32(secretBase32),
    });
  }

  /** Secreto nuevo: en claro para mostrarlo una vez, y cifrado para guardarlo (R-AUTH-11). */
  generate(email: string): { secret: string; otpauthUri: string; encrypted: Buffer } {
    const secret = new Secret({ size: 20 }).base32;
    return {
      secret,
      otpauthUri: this.totp(email, secret).toString(),
      encrypted: encryptSecret(this.config.values.TOTP_ENC_KEY, secret),
    };
  }

  /** Acepta el código del período actual y uno para cada lado (relojes de celular corridos). */
  verify(email: string, encrypted: Buffer, token: string): boolean {
    const secret = decryptSecret(this.config.values.TOTP_ENC_KEY, encrypted);
    return (
      this.totp(email, secret).validate({
        token,
        timestamp: this.clock.now().getTime(),
        window: 1,
      }) !== null
    );
  }

  /** Código vigente de un secreto en claro (para los tests). */
  currentCode(secretBase32: string): string {
    return this.totp('test', secretBase32).generate({ timestamp: this.clock.now().getTime() });
  }
}
