import { MovementReason } from '../common/enums';
import { dateParam, defineQueryCodec, enumParam, idParam, pageParam } from '../common/query-codec';

/** Historial de stock del panel (`GET admin/stock/movements`). */
export const stockMovementQuery = defineQueryCodec({
  variantId: idParam('variante'),
  reason: enumParam('motivo', MovementReason.options),
  from: dateParam('desde'),
  to: dateParam('hasta'),
  page: pageParam(),
});
export type StockMovementQuery = ReturnType<typeof stockMovementQuery.parse>;

/** Historial de una variante (`GET admin/stock/:variantId/movements`): solo la página. */
export const variantMovementQuery = defineQueryCodec({ page: pageParam() });
