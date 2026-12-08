import { Injectable } from '@nestjs/common';
import { createTransport, type Transporter } from 'nodemailer';
import { AppConfig } from '../config/config';

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

/** Envío de emails transaccionales (ADR 0009). La implementación se elige por configuración. */
export abstract class EmailSender {
  abstract send(message: EmailMessage): Promise<void>;
}

/** SMTP sin autenticación: Mailpit en desarrollo y en los tests (D9 del 04). */
@Injectable()
export class SmtpEmailSender extends EmailSender {
  private readonly transport: Transporter;

  constructor(private readonly config: AppConfig) {
    super();
    this.transport = createTransport({
      host: config.values.SMTP_HOST,
      port: config.values.SMTP_PORT,
      secure: false,
      ignoreTLS: !config.isProduction,
    });
  }

  async send(message: EmailMessage): Promise<void> {
    await this.transport.sendMail({ from: this.config.values.EMAIL_FROM, ...message });
  }
}

export class EmailDeliveryError extends Error {}

/**
 * Resend por su API HTTP, sin SDK (D9 del 04). Se testea solo contra un servidor HTTP falso
 * local: nunca contra la red. Producción: A COMPLETAR EN EL 10.
 */
@Injectable()
export class ResendEmailSender extends EmailSender {
  constructor(
    private readonly config: AppConfig,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {
    super();
  }

  async send(message: EmailMessage): Promise<void> {
    const response = await this.fetchImpl(
      `${this.config.values.RESEND_BASE_URL.replace(/\/$/, '')}/emails`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.config.values.RESEND_API_KEY ?? ''}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: this.config.values.EMAIL_FROM,
          to: [message.to],
          subject: message.subject,
          text: message.text,
          html: message.html,
        }),
      },
    );
    if (!response.ok) {
      // Sin el cuerpo ni la clave: solo el estado.
      throw new EmailDeliveryError(`Resend respondió ${response.status}`);
    }
  }
}

export function createEmailSender(config: AppConfig): EmailSender {
  return config.values.EMAIL_TRANSPORT === 'resend'
    ? new ResendEmailSender(config)
    : new SmtpEmailSender(config);
}
