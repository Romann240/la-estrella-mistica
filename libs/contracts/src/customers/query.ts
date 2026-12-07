import { defineQueryCodec, pageParam, textParam } from '../common/query-codec';

/** Clientes del panel (`GET admin/customers`): búsqueda por nombre, email o teléfono. */
export const adminCustomerQuery = defineQueryCodec({
  q: textParam('q'),
  page: pageParam(),
});
export type AdminCustomerQuery = ReturnType<typeof adminCustomerQuery.parse>;
