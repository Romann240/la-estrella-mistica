import { OrderStatus, PaymentStatus, ShippingMethodKind } from '../common/enums';
import {
  dateParam,
  defineQueryCodec,
  enumParam,
  flagParam,
  pageParam,
  textParam,
} from '../common/query-codec';

/**
 * Filtros de pedidos del panel (`GET admin/orders`), en la URL del panel.
 * Los valores de estado van con su identificador (`estado=pending_payment`).
 */
export const adminOrderQuery = defineQueryCodec({
  /** Código, email o nombre del cliente. */
  q: textParam('q'),
  status: enumParam('estado', OrderStatus.options),
  paymentStatus: enumParam('pago', PaymentStatus.options),
  shippingMethodKind: enumParam('metodo', ShippingMethodKind.options),
  refundPending: flagParam('reembolso', 'pendiente'),
  from: dateParam('desde'),
  to: dateParam('hasta'),
  page: pageParam(),
});
export type AdminOrderQuery = ReturnType<typeof adminOrderQuery.parse>;

/** Mis pedidos (`GET me/orders`): solo la página. */
export const customerOrderQuery = defineQueryCodec({ page: pageParam() });
export type CustomerOrderQuery = ReturnType<typeof customerOrderQuery.parse>;
