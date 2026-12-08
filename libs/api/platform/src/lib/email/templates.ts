import type { EmailMessage } from './email-sender';

/**
 * Plantillas de los emails transaccionales en es-AR (D9 del 04). Los textos son A VALIDAR.
 * Colores: `libs/ui/tokens` todavía no tiene tokens, así que van como constantes
 * (A COMPLETAR EN EL 08: leerlos de los tokens).
 */
export const EMAIL_COLORS = {
  background: '#f6efe6',
  surface: '#fffaf4',
  text: '#241628',
  brand: '#241628',
  accent: '#e8c89a',
  muted: '#6b5b6e',
} as const;

const STORE_NAME = 'La Estrella Mística';

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
}

function layout(title: string, paragraphs: string[], code: string): string {
  const c = EMAIL_COLORS;
  const body = paragraphs
    .map((p) => `<p style="margin:0 0 16px;color:${c.text}">${escapeHtml(p)}</p>`)
    .join('');
  return `<!doctype html><html lang="es-AR"><body style="margin:0;background:${c.background};font-family:Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" style="max-width:480px;background:${c.surface};border-radius:8px;padding:32px">
<tr><td><p style="margin:0 0 24px;color:${c.brand};font-size:20px;font-family:Georgia,serif">${STORE_NAME}</p>
<h1 style="margin:0 0 16px;font-size:22px;color:${c.brand}">${escapeHtml(title)}</h1>${body}
<p style="margin:24px 0;font-size:32px;letter-spacing:8px;font-weight:bold;color:${c.brand};background:${c.accent};text-align:center;padding:12px;border-radius:6px">${escapeHtml(code)}</p>
<p style="margin:0;color:${c.muted};font-size:13px">Si no fuiste vos, ignorá este email.</p></td></tr></table></td></tr></table></body></html>`;
}

function message(
  to: string,
  subject: string,
  title: string,
  paragraphs: string[],
  code: string,
): EmailMessage {
  const text = [
    title,
    '',
    ...paragraphs,
    '',
    `Código: ${code}`,
    '',
    'Si no fuiste vos, ignorá este email.',
    '',
    STORE_NAME,
  ].join('\n');
  return { to, subject, text, html: layout(title, paragraphs, code) };
}

export function adminLoginCodeEmail(to: string, code: string, minutes: number): EmailMessage {
  return message(
    to,
    `Tu código para entrar al panel: ${code}`,
    'Entrá al panel',
    [`Usá este código para entrar al panel de ${STORE_NAME}. Vence en ${minutes} minutos.`],
    code,
  );
}

export function emailVerificationEmail(
  to: string,
  name: string,
  code: string,
  minutes: number,
): EmailMessage {
  return message(
    to,
    `Tu código de verificación: ${code}`,
    `Hola, ${name}`,
    ['Para terminar tu cuenta, confirmá tu email con este código.', `Vence en ${minutes} minutos.`],
    code,
  );
}

export function passwordResetEmail(to: string, code: string, minutes: number): EmailMessage {
  return message(
    to,
    `Tu código para cambiar la contraseña: ${code}`,
    'Cambiá tu contraseña',
    [
      'Usá este código para elegir una contraseña nueva.',
      `Vence en ${minutes} minutos. Al cambiarla, se cierran tus sesiones abiertas.`,
    ],
    code,
  );
}
