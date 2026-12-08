// Genera el .env local a partir de .env.example, con secretos aleatorios.
// Uso: pnpm dev:env            (si ya existe .env, solo agrega las claves que falten)
//      pnpm dev:env -- --force (lo regenera; ojo: el volumen de Postgres conserva la contraseña vieja)
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const examplePath = join(root, '.env.example');
const envPath = join(root, '.env');
const force = process.argv.includes('--force');

const password = () => randomBytes(24).toString('base64url');
/** Valores que se generan en lugar de copiar el de .env.example. */
const generators = {
  POSTGRES_PASSWORD: password,
  S3_SECRET_KEY: password,
  AUTH_SECRET: () => randomBytes(48).toString('base64url'),
  TOTP_ENC_KEY: () => randomBytes(32).toString('base64'),
};

const parse = (text) =>
  Object.fromEntries(
    text
      .replace(/\r\n/g, '\n')
      .split('\n')
      .map((line) => /^([A-Z0-9_]+)=(.*)$/.exec(line))
      .filter(Boolean)
      .map((match) => [match[1], match[2]]),
  );

const exampleLines = readFileSync(examplePath, 'utf8').replace(/\r\n/g, '\n').split('\n');
const exampleValues = parse(exampleLines.join('\n'));

if (existsSync(envPath) && !force) {
  // Completa las claves nuevas sin tocar las existentes (por ejemplo, la contraseña de Postgres).
  const current = readFileSync(envPath, 'utf8');
  const existing = parse(current);
  const missing = Object.keys(exampleValues).filter((key) => !(key in existing));
  if (missing.length === 0) {
    console.log(
      'Ya existe .env y tiene todas las claves; no lo toco. Para regenerarlo: pnpm dev:env -- --force',
    );
    process.exit(0);
  }
  const added = missing.map((key) => `${key}=${generators[key]?.() ?? exampleValues[key]}`);
  const separator = current.endsWith('\n') || current === '' ? '' : '\n';
  writeFileSync(
    envPath,
    `${current}${separator}\n# Agregadas por pnpm dev:env\n${added.join('\n')}\n`,
    'utf8',
  );
  console.log(`Agregué a .env: ${missing.join(', ')}.`);
  process.exit(0);
}

const values = {};
const output = exampleLines.map((line) => {
  const match = /^([A-Z0-9_]+)=(.*)$/.exec(line);
  if (!match) return line;
  const [, key, value] = match;
  values[key] = generators[key]?.() ?? value;
  return `${key}=${values[key]}`;
});

const databaseUrl = `postgres://${values.POSTGRES_USER}:${values.POSTGRES_PASSWORD}@localhost:5432/${values.POSTGRES_DB}`;
const result = output.map((line) =>
  line.startsWith('DATABASE_URL=') ? `DATABASE_URL=${databaseUrl}` : line,
);

writeFileSync(envPath, result.join('\n'), 'utf8');
console.log(`Listo: ${envPath} (secretos aleatorios para Postgres, RustFS, sesiones y TOTP).`);
