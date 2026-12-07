// Genera el .env local a partir de .env.example, con contraseñas aleatorias para Docker.
// Uso: pnpm dev:env            (no pisa un .env existente)
//      pnpm dev:env -- --force (lo regenera; ojo: el volumen de Postgres conserva la contraseña vieja)
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const examplePath = join(root, '.env.example');
const envPath = join(root, '.env');
const force = process.argv.includes('--force');

if (existsSync(envPath) && !force) {
  console.log('Ya existe .env; no lo toco. Para regenerarlo: pnpm dev:env -- --force');
  process.exit(0);
}

const secret = () => randomBytes(24).toString('base64url');
const generated = { POSTGRES_PASSWORD: secret(), S3_SECRET_KEY: secret() };

const lines = readFileSync(examplePath, 'utf8').replace(/\r\n/g, '\n').split('\n');
const values = {};
const output = lines.map((line) => {
  const match = /^([A-Z0-9_]+)=(.*)$/.exec(line);
  if (!match) return line;
  const [, key, value] = match;
  values[key] = generated[key] ?? value;
  return `${key}=${values[key]}`;
});

const databaseUrl = `postgres://${values.POSTGRES_USER}:${values.POSTGRES_PASSWORD}@localhost:5432/${values.POSTGRES_DB}`;
const result = output.map((line) =>
  line.startsWith('DATABASE_URL=') ? `DATABASE_URL=${databaseUrl}` : line,
);

writeFileSync(envPath, result.join('\n'), 'utf8');
console.log(`Listo: ${envPath} (contraseñas aleatorias para Postgres y RustFS).`);
