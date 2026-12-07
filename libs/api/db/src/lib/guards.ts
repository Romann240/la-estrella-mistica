/** Hosts que cuentan como base local para los scripts destructivos (`db:reset`, D6 del 03B). */
const LOCAL_HOSTS = ['localhost', '127.0.0.1', '::1', '[::1]'];

export function isLocalDatabaseUrl(url: string): boolean {
  return LOCAL_HOSTS.includes(new URL(url).hostname);
}

export function assertLocalDatabase(url: string): void {
  if (!isLocalDatabaseUrl(url)) {
    throw new Error(
      `Este script solo corre contra la base local; DATABASE_URL apunta a ${new URL(url).hostname}.`,
    );
  }
}
