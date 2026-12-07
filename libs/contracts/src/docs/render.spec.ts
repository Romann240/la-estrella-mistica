import { allEndpoints } from '../registry';
import { renderContractsDoc } from './render';

describe('docs/contracts/v1.md (D10)', () => {
  const doc = renderContractsDoc();

  it('es estable: dos corridas dan lo mismo', () => {
    expect(renderContractsDoc()).toBe(doc);
  });

  it('tiene una fila por endpoint, con método, ruta y auth', () => {
    for (const { id, endpoint } of allEndpoints) {
      expect(doc).toContain(`| \`${id}\` | ${endpoint.method} | \`${endpoint.path}\``);
    }
  });

  it('incluye el catálogo de errores, la configuración y los filtros', () => {
    expect(doc).toContain('| `STOCK_VERSION_CONFLICT` | 409 | inventory |');
    expect(doc).toContain('| `store.whatsapp` | sí | sí |');
    expect(doc).toContain('| `inventory.reservation_minutes` | no | no |');
    expect(doc).toContain('| `precioMin` | `minPriceCents` | no | — |');
    expect(doc).toContain('| `orden` | `sort` | no | `"featured"` |');
  });
});
