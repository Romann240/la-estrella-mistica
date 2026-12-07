import {
  attributeListParam,
  defineQueryCodec,
  flagParam,
  mappedEnumParam,
  pageParam,
  pesosParam,
  slugListParam,
  slugParam,
  textParam,
} from '../common/query-codec';

/**
 * Filtros del catálogo de la tienda, en la URL y en `GET catalog/products` (D6, R-CAT-09).
 *
 * `?q=lavanda&categoria=velas&intencion=limpieza&atributo=Aroma:Lavanda&precioMin=3000&stock=disponible&orden=precio-asc&pagina=2`
 */
export const catalogSort = {
  featured: 'destacados',
  newest: 'novedades',
  price_asc: 'precio-asc',
  price_desc: 'precio-desc',
  name: 'nombre',
} as const;

export const catalogQuery = defineQueryCodec({
  q: textParam('q'),
  category: slugParam('categoria'),
  intentions: slugListParam('intencion'),
  attributes: attributeListParam('atributo'),
  minPriceCents: pesosParam('precioMin'),
  maxPriceCents: pesosParam('precioMax'),
  inStockOnly: flagParam('stock', 'disponible'),
  sort: mappedEnumParam('orden', catalogSort, 'featured'),
  page: pageParam(),
});
export type CatalogQuery = ReturnType<typeof catalogQuery.parse>;

/**
 * Buscador de productos del panel (`GET admin/products/search` y la exportación CSV).
 * Mismos nombres que el catálogo, más el estado de stock y si está activo.
 */
export const adminProductSort = {
  name: 'nombre',
  newest: 'novedades',
  price_asc: 'precio-asc',
  price_desc: 'precio-desc',
  stock_asc: 'stock-asc',
} as const;

export const adminProductQuery = defineQueryCodec({
  q: textParam('q'),
  category: slugParam('categoria'),
  intentions: slugListParam('intencion'),
  attributes: attributeListParam('atributo'),
  minPriceCents: pesosParam('precioMin'),
  maxPriceCents: pesosParam('precioMax'),
  stockStatus: mappedEnumParam('stock', { available: 'disponible', low: 'bajo', out: 'sin' }),
  active: mappedEnumParam('estado', { active: 'activo', inactive: 'inactivo' }),
  sort: mappedEnumParam('orden', adminProductSort, 'name'),
  page: pageParam(),
});
export type AdminProductQuery = ReturnType<typeof adminProductQuery.parse>;
