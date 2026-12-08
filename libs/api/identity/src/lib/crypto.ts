import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  randomInt,
  timingSafeEqual,
} from 'node:crypto';

/** Código de un solo uso de 6 dígitos (R-AUTH-02). */
export function generateCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, '0');
}

/** Hash de un código con HMAC: sin el secreto, la tabla no sirve para probar códigos offline. */
export function hashCode(secret: string, code: string): string {
  return createHmac('sha256', secret).update(code).digest('hex');
}

export function sameHex(a: string, b: string): boolean {
  const left = Buffer.from(a, 'hex');
  const right = Buffer.from(b, 'hex');
  return left.length === right.length && timingSafeEqual(left, right);
}

/** Id de sesión que viaja en la cookie: 256 bits aleatorios. */
export function generateSessionToken(): string {
  return randomBytes(32).toString('base64url');
}

/** En la base se guarda el SHA-256 del id, nunca el id (R-AUTH-07). */
export function hashSessionToken(token: string): Buffer {
  return createHash('sha256').update(token).digest();
}

/** Cifra el secreto TOTP con AES-256-GCM (R-AUTH-11): iv (12) + tag (16) + texto cifrado. */
export function encryptSecret(keyBase64: string, plaintext: string): Buffer {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', Buffer.from(keyBase64, 'base64'), iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]);
}

export function decryptSecret(keyBase64: string, payload: Buffer): string {
  const decipher = createDecipheriv(
    'aes-256-gcm',
    Buffer.from(keyBase64, 'base64'),
    payload.subarray(0, 12),
  );
  decipher.setAuthTag(payload.subarray(12, 28));
  return Buffer.concat([decipher.update(payload.subarray(28)), decipher.final()]).toString('utf8');
}

/** Alfabeto de los códigos de recuperación: sin 0, O, 1, I ni L, para que no se confundan. */
const RECOVERY_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/** `XXXX-XXXX`: 8 caracteres de un alfabeto de 31 (unos 40 bits). */
export function generateRecoveryCode(): string {
  const chars = Array.from(
    { length: 8 },
    () => RECOVERY_ALPHABET[randomInt(0, RECOVERY_ALPHABET.length)],
  );
  return `${chars.slice(0, 4).join('')}-${chars.slice(4).join('')}`;
}

/** Normaliza lo que escribe el admin (mayúsculas, sin espacios) antes de hashear. */
export function normalizeRecoveryCode(code: string): string {
  return code.trim().toUpperCase().replace(/\s+/g, '');
}
