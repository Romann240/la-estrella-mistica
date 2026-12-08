import { implementedEndpoints } from '@estrella/api/platform';
import { allEndpoints, type EndpointGroup, type EndpointId } from '@estrella/contracts';
// Importar la app registra los @Endpoint de todos los módulos.
import './app.module';

/** Grupos del registro cuyos módulos ya están implementados. Se suman a medida que avanzan los prompts. */
const IMPLEMENTED_GROUPS: readonly EndpointGroup[] = ['identity', 'adminAuth', 'customers'];

/** Endpoints de esos grupos que todavía no tienen controlador, con el prompt que los implementa. */
const PENDING: Partial<Record<EndpointId, string>> = {
  'customers.listFavorites': 'A COMPLETAR EN EL 05 (necesita el catálogo)',
  'customers.addFavorite': 'A COMPLETAR EN EL 05 (necesita el catálogo)',
  'customers.removeFavorite': 'A COMPLETAR EN EL 05 (necesita el catálogo)',
  'customers.adminList': 'A COMPLETAR EN EL 06 (la ficha trae los pedidos)',
  'customers.adminGet': 'A COMPLETAR EN EL 06 (la ficha trae los pedidos)',
};

describe('D2: endpoints del contrato con controlador', () => {
  const implemented = implementedEndpoints();

  it('cada endpoint de un módulo implementado tiene su controlador (salvo los pendientes)', () => {
    const missing = allEndpoints
      .filter((e) => IMPLEMENTED_GROUPS.includes(e.group) && !PENDING[e.id])
      .filter((e) => !implemented.has(e.endpoint))
      .map((e) => e.id);
    expect(missing).toEqual([]);
  });

  it('la lista de pendientes no tiene endpoints que ya se implementaron', () => {
    const done = allEndpoints
      .filter((e) => PENDING[e.id] && implemented.has(e.endpoint))
      .map((e) => e.id);
    expect(done).toEqual([]);
  });

  it('no hay controladores de endpoints que no están en el registro', () => {
    const registered = new Set(allEndpoints.map((e) => e.endpoint));
    expect([...implemented].filter((endpoint) => !registered.has(endpoint))).toEqual([]);
  });
});
