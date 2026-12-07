import { catalogQuery, adminProductQuery } from '../catalog/query';
import { API_PREFIX } from '../common/endpoint';
import { errorCatalog, errorCodes } from '../common/errors';
import type { QueryField } from '../common/query-codec';
import { adminCustomerQuery } from '../customers/query';
import { stockMovementQuery } from '../inventory/query';
import { adminOrderQuery, withdrawalRequestQuery } from '../orders/query';
import { allEndpoints, type ApiModule } from '../registry';
import { publicSettingKeys, settingKeys, settingSchemas } from '../settings/schemas';

/**
 * Arma `docs/contracts/v1.md` a partir del registro (D10). Es una función pura: la escribe
 * `scripts/generate-docs.ts` y la CI verifica que el archivo commiteado esté al día.
 */
export function renderContractsDoc(): string {
  const lines: string[] = [];
  const push = (...items: string[]) => lines.push(...items);

  push(
    '# Contratos v1',
    '',
    '> **Archivo generado** por `pnpm nx run contracts:docs` a partir de `libs/contracts`. No se edita a mano: la CI falla si no coincide con el registro.',
    '',
    '## Convenciones',
    '',
    `- Todas las rutas van bajo \`${API_PREFIX}\`.`,
    '- **Auth:** `public` (sin sesión), `customer` (sesión de cliente) o `admin` (sesión de admin). La sesión viaja en una cookie HttpOnly.',
    '- **CSRF:** todo lo que no es `GET` exige el header `X-XSRF-TOKEN` con el valor de la cookie `XSRF-TOKEN` (`GET auth/csrf` la deja).',
    '- **Errores:** `application/problem+json` con `type: about:blank` y un `code` del catálogo de abajo.',
    '- La columna **Errores** lista los propios del endpoint. Además, cualquiera puede responder `INTERNAL_ERROR`; los que reciben datos, `VALIDATION_FAILED`; los que piden sesión, `UNAUTHENTICATED`, `SESSION_EXPIRED` y `FORBIDDEN`; y los que no son `GET`, `CSRF_INVALID`.',
    '- **Éxito:** el estado HTTP cuando sale bien. `204` y `202` no tienen cuerpo; `csv` devuelve `text/csv`.',
    '',
  );

  const modules = [...new Set(allEndpoints.map((e) => e.module))] as ApiModule[];
  push('## Endpoints', '', `Son ${allEndpoints.length} en total.`, '');
  for (const module of modules) {
    push(
      `### ${module}`,
      '',
      '| Id | Método | Ruta | Auth | Éxito | Errores |',
      '| --- | --- | --- | --- | --- | --- |',
    );
    for (const { id, endpoint } of allEndpoints.filter((e) => e.module === module)) {
      const success =
        endpoint.responseKind === 'csv'
          ? `${endpoint.successStatus} csv`
          : String(endpoint.successStatus);
      const body = endpoint.bodyKind === 'multipart' ? ' (multipart)' : '';
      const errors = endpoint.errors.length
        ? endpoint.errors.map((code) => `\`${code}\``).join(', ')
        : '—';
      push(
        `| \`${id}\` | ${endpoint.method} | \`${endpoint.path}\`${body} | ${endpoint.auth} | ${success} | ${errors} |`,
      );
    }
    push('');
  }

  push('## Catálogo de errores', '', '| `code` | HTTP | Módulo |', '| --- | --- | --- |');
  for (const code of errorCodes)
    push(`| \`${code}\` | ${errorCatalog[code].status} | ${errorCatalog[code].module} |`);
  push(
    '',
    'Los mensajes sugeridos y cuándo ocurre cada uno están en [`docs/domain/errores.md`](../domain/errores.md).',
    '',
  );

  push(
    '## Configuración',
    '',
    '| Clave | Pública | Acepta `null` (A VALIDAR) |',
    '| --- | --- | --- |',
  );
  for (const key of settingKeys) {
    const isPublic = (publicSettingKeys as readonly string[]).includes(key) ? 'sí' : 'no';
    const nullable = settingSchemas[key].safeParse(null).success ? 'sí' : 'no';
    push(`| \`${key}\` | ${isPublic} | ${nullable} |`);
  }
  push('');

  const codecs: [string, Record<string, QueryField<unknown>>][] = [
    ['catalogQuery (`GET catalog/products`)', catalogQuery.fields],
    ['adminProductQuery (`GET admin/products/search` y `export.csv`)', adminProductQuery.fields],
    ['adminOrderQuery (`GET admin/orders`)', adminOrderQuery.fields],
    ['stockMovementQuery (`GET admin/stock/movements`)', stockMovementQuery.fields],
    ['adminCustomerQuery (`GET admin/customers`)', adminCustomerQuery.fields],
    ['withdrawalRequestQuery (`GET admin/withdrawal-requests`)', withdrawalRequestQuery.fields],
  ];
  push(
    '## Filtros en la URL',
    '',
    'Los mismos nombres en la URL del front y en la query de la API (R-CAT-09). Los valores por defecto no se escriben.',
    '',
  );
  for (const [title, fields] of codecs) {
    push(
      `### ${title}`,
      '',
      '| Parámetro | Campo | Repetible | Por defecto |',
      '| --- | --- | --- | --- |',
    );
    for (const [key, field] of Object.entries(fields)) {
      const fallback =
        field.defaultValue === undefined ? '—' : `\`${JSON.stringify(field.defaultValue)}\``;
      push(`| \`${field.param}\` | \`${key}\` | ${field.multi ? 'sí' : 'no'} | ${fallback} |`);
    }
    push('');
  }

  return lines.join('\n');
}
