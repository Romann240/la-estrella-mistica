/** Cliente mínimo de la API HTTP de Mailpit para los tests (https://mailpit.axllent.org/docs/api-v1/). */
export interface MailpitAddress {
  smtpHost: string;
  smtpPort: number;
  apiUrl: string;
}

interface MessageSummary {
  ID: string;
  Subject: string;
  To: { Address: string }[];
}

export interface MailpitMessage {
  id: string;
  subject: string;
  text: string;
  html: string;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export class MailpitClient {
  constructor(private readonly apiUrl: string) {}

  private async json<T>(path: string, init?: RequestInit): Promise<T> {
    const response = await fetch(`${this.apiUrl}${path}`, init);
    if (!response.ok) throw new Error(`Mailpit respondió ${response.status} en ${path}`);
    return (await response.json()) as T;
  }

  /** Borra todos los mensajes. */
  async clear(): Promise<void> {
    await fetch(`${this.apiUrl}/api/v1/messages`, { method: 'DELETE' });
  }

  /** Mensajes para una dirección, del más nuevo al más viejo. */
  async messagesFor(to: string): Promise<MessageSummary[]> {
    const query = encodeURIComponent(`to:"${to}"`);
    const result = await this.json<{ messages: MessageSummary[] }>(`/api/v1/search?query=${query}`);
    return result.messages;
  }

  /** Espera el último mensaje para una dirección (el envío es asíncrono). */
  async latestFor(to: string, timeoutMs = 5_000): Promise<MailpitMessage> {
    const deadline = Date.now() + timeoutMs;
    for (;;) {
      const [latest] = await this.messagesFor(to);
      if (latest) {
        const full = await this.json<{ ID: string; Subject: string; Text: string; HTML: string }>(
          `/api/v1/message/${latest.ID}`,
        );
        return { id: full.ID, subject: full.Subject, text: full.Text, html: full.HTML };
      }
      if (Date.now() > deadline) throw new Error(`No llegó ningún email para ${to}`);
      await sleep(100);
    }
  }

  /** El código de 6 dígitos del último email para esa dirección. */
  async codeFor(to: string): Promise<string> {
    const message = await this.latestFor(to);
    const match = /Código: (\d{6})/.exec(message.text);
    if (!match?.[1]) throw new Error(`El último email para ${to} no tiene código`);
    return match[1];
  }

  /**
   * Corre `action` y espera el email nuevo que provoca (los envíos son asíncronos: si ya
   * había mensajes para esa dirección, `codeFor` podría leer el anterior). Devuelve su código.
   */
  async nextCodeFor(
    to: string,
    action: () => Promise<unknown>,
    timeoutMs = 5_000,
  ): Promise<string> {
    const before = await this.countFor(to);
    await action();
    const deadline = Date.now() + timeoutMs;
    while ((await this.countFor(to)) <= before) {
      if (Date.now() > deadline) throw new Error(`No llegó un email nuevo para ${to}`);
      await sleep(100);
    }
    return this.codeFor(to);
  }

  async countFor(to: string): Promise<number> {
    return (await this.messagesFor(to)).length;
  }
}
