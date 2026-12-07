import { adminCatalogEndpoints } from './catalog/admin-endpoints';
import { catalogEndpoints } from './catalog/endpoints';
import type { Endpoint } from './common/endpoint';
import { customersEndpoints } from './customers/endpoints';
import { adminAuthEndpoints } from './identity/admin-endpoints';
import { identityEndpoints } from './identity/endpoints';
import { inventoryEndpoints } from './inventory/endpoints';
import { mediaEndpoints } from './media/endpoints';
import { ordersEndpoints } from './orders/endpoints';
import { settingsEndpoints } from './settings/endpoints';
import { shippingEndpoints } from './shipping/endpoints';
import { adminTherapiesEndpoints } from './therapies/admin-endpoints';
import { therapiesEndpoints } from './therapies/endpoints';

/**
 * Registro de endpoints v1: la única frontera entre el front y el back (ADR 0004).
 * El id de cada endpoint es `grupo.nombre` (por ejemplo `orders.create`) y no cambia.
 */
export const endpoints = {
  identity: identityEndpoints,
  adminAuth: adminAuthEndpoints,
  customers: customersEndpoints,
  catalog: catalogEndpoints,
  adminCatalog: adminCatalogEndpoints,
  inventory: inventoryEndpoints,
  orders: ordersEndpoints,
  shipping: shippingEndpoints,
  therapies: therapiesEndpoints,
  adminTherapies: adminTherapiesEndpoints,
  media: mediaEndpoints,
  settings: settingsEndpoints,
} as const;

export type EndpointGroup = keyof typeof endpoints;
export type EndpointId = {
  [G in EndpointGroup]: `${G}.${keyof (typeof endpoints)[G] & string}`;
}[EndpointGroup];

/** Módulo de la API dueño de cada grupo. */
export const endpointGroupModule = {
  identity: 'identity',
  adminAuth: 'identity',
  customers: 'customers',
  catalog: 'catalog',
  adminCatalog: 'catalog',
  inventory: 'inventory',
  orders: 'orders',
  shipping: 'shipping',
  therapies: 'therapies',
  adminTherapies: 'therapies',
  media: 'media',
  settings: 'settings',
} as const satisfies Record<EndpointGroup, string>;

export type ApiModule = (typeof endpointGroupModule)[EndpointGroup];

export interface RegisteredEndpoint {
  id: EndpointId;
  group: EndpointGroup;
  module: ApiModule;
  endpoint: Endpoint;
}

/** Todos los endpoints, en el orden del registro. */
export const allEndpoints: readonly RegisteredEndpoint[] = (
  Object.entries(endpoints) as [EndpointGroup, Record<string, Endpoint>][]
).flatMap(([group, groupEndpoints]) =>
  Object.entries(groupEndpoints).map(([name, endpoint]) => ({
    id: `${group}.${name}` as EndpointId,
    group,
    module: endpointGroupModule[group],
    endpoint,
  })),
);

/** Busca un endpoint por su id (`orders.create`). */
export function getEndpoint(id: EndpointId): Endpoint {
  const found = allEndpoints.find((entry) => entry.id === id);
  if (!found) throw new Error(`Endpoint desconocido: ${id}`);
  return found.endpoint;
}
