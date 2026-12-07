import { z } from 'zod';
import { defineEndpoint } from '../common/endpoint';
import { pageOf } from '../common/pagination';
import { Slug } from '../common/primitives';
import { catalogQuery } from './query';
import { CatalogFilters, ProductCard, ProductDetail } from './schemas';

/** Catálogo público de la tienda. Solo productos y variantes activos (R-CAT-07). */
export const catalogEndpoints = {
  listProducts: defineEndpoint({
    method: 'GET',
    path: 'catalog/products',
    summary: 'Catálogo con filtros de la URL (D6), paginado de a 24',
    auth: 'public',
    query: catalogQuery.schema,
    response: pageOf(ProductCard),
    errors: [],
  }),
  getProduct: defineEndpoint({
    method: 'GET',
    path: 'catalog/products/:slug',
    summary: 'Ficha del producto con sus variantes activas y el disponible de cada una',
    auth: 'public',
    params: z.object({ slug: Slug }),
    response: ProductDetail,
    errors: ['NOT_FOUND'],
  }),
  listFeatured: defineEndpoint({
    method: 'GET',
    path: 'catalog/featured',
    summary: 'Destacados en orden (el primero es el spotlight, R-CAT-06)',
    auth: 'public',
    response: z.array(ProductCard),
    errors: [],
  }),
  getFilters: defineEndpoint({
    method: 'GET',
    path: 'catalog/filters',
    summary: 'Categorías, intenciones, valores de atributos y rango de precios disponibles',
    auth: 'public',
    response: CatalogFilters,
    errors: [],
  }),
};
