import { z } from 'zod';
import { defineEndpoint } from '../common/endpoint';
import { pageOf } from '../common/pagination';
import { Id } from '../common/primitives';
import { stockMovementQuery, variantMovementQuery } from './query';
import { StockLevel, StockMovement, UpdateStockBody } from './schemas';

const variantParams = z.object({ variantId: Id });

/** Stock en el panel (flujo 6). */
export const inventoryEndpoints = {
  update: defineEndpoint({
    method: 'PATCH',
    path: 'admin/stock/:variantId',
    summary:
      'Fija el stock físico con bloqueo optimista y registra el movimiento (R-STOCK-05 a R-STOCK-08)',
    auth: 'admin',
    params: variantParams,
    body: UpdateStockBody,
    response: StockLevel,
    errors: ['NOT_FOUND', 'STOCK_VERSION_CONFLICT', 'STOCK_BELOW_RESERVED'],
  }),
  listVariantMovements: defineEndpoint({
    method: 'GET',
    path: 'admin/stock/:variantId/movements',
    summary: 'Historial de movimientos de una variante, del más nuevo al más viejo',
    auth: 'admin',
    params: variantParams,
    query: variantMovementQuery.schema,
    response: pageOf(StockMovement),
    errors: ['NOT_FOUND'],
  }),
  listMovements: defineEndpoint({
    method: 'GET',
    path: 'admin/stock/movements',
    summary: 'Historial de stock de todas las variantes, con filtros de la URL',
    auth: 'admin',
    query: stockMovementQuery.schema,
    response: pageOf(StockMovement),
    errors: [],
  }),
};
