// Escribe docs/contracts/v1.md a partir del registro. Uso: pnpm nx run contracts:docs
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderContractsDoc } from '../src/docs/render';

const target = join(import.meta.dirname, '..', '..', '..', 'docs', 'contracts', 'v1.md');
writeFileSync(target, renderContractsDoc(), 'utf8');
console.log(`Listo: ${target}`);
