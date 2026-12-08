import { problem } from '@estrella/api/platform';
import { parsePhoneNumberFromString } from 'libphonenumber-js';

/**
 * Teléfono argentino (D12 del 04): se acepta como lo escribe la persona ("11 2345-6789",
 * "+54 9 11 2345 6789") y se guarda en E.164. Si no es un número argentino válido,
 * `VALIDATION_FAILED` en el campo `phone`.
 */
export function normalizeArgentinePhone(input: string, path = 'phone'): string {
  const parsed = parsePhoneNumberFromString(input, 'AR');
  if (!parsed || parsed.country !== 'AR' || !parsed.isValid()) {
    throw problem('VALIDATION_FAILED', {
      errors: [{ path, message: 'No es un teléfono argentino válido' }],
    });
  }
  return parsed.format('E.164');
}
