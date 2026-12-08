// CLI de admins (D11 del 04, docs/runbooks/admin.md).
//   pnpm api:admin create <email>       alta de un admin (idempotente)
//   pnpm api:admin reset-totp <email>   borra su TOTP y sus códigos de recuperación y cierra sus sesiones
import { createDatabase, createPool } from '@estrella/api/db';
import { AuditService, createEmailSender, loadConfig, SystemClock } from '@estrella/api/platform';
import { AccountsService } from '../src/lib/accounts.service';
import { AdminAuthService } from '../src/lib/admin-auth.service';
import { CodesService } from '../src/lib/codes.service';
import { RateLimiter } from '../src/lib/rate-limiter.service';
import { SessionsService } from '../src/lib/sessions.service';
import { TotpService } from '../src/lib/totp.service';

const USAGE = 'Uso: pnpm api:admin create <email> | pnpm api:admin reset-totp <email>';

async function main(): Promise<void> {
  const [command, email] = process.argv.slice(2);
  if (!command || !email || !['create', 'reset-totp'].includes(command)) {
    console.error(USAGE);
    process.exitCode = 2;
    return;
  }
  const config = loadConfig();
  const pool = createPool(config.values.DATABASE_URL, { max: 2 });
  const db = createDatabase(pool);
  const clock = new SystemClock();
  // Sin el contenedor de Nest (tsx no emite la metadata de los decoradores): se arma a mano.
  const accounts = new AccountsService(db, clock);
  const sessions = new SessionsService(db, clock);
  const admins = new AdminAuthService(
    db,
    accounts,
    new CodesService(db, clock, config),
    sessions,
    new TotpService(config, clock),
    new RateLimiter(db, clock),
    createEmailSender(config),
    new AuditService(db),
    config,
    clock,
  );
  try {
    if (command === 'create') {
      const result = await admins.createAdmin(email);
      console.log(
        result === 'created' ? `Admin creado: ${email}` : `Ya existía un admin con ${email}.`,
      );
    } else {
      const done = await admins.resetTotp(email);
      if (done)
        console.log(`TOTP reseteado para ${email}: en el próximo ingreso lo configura de nuevo.`);
      else {
        console.error(`No hay un admin con ${email}.`);
        process.exitCode = 1;
      }
    }
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
