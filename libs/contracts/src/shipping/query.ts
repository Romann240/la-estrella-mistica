import { defineQueryCodec, idParam } from '../common/query-codec';

/** Tarifas del panel (`GET admin/shipping/rates`), filtradas por método. */
export const shippingRateQuery = defineQueryCodec({
  methodId: idParam('metodo'),
});
export type ShippingRateQuery = ReturnType<typeof shippingRateQuery.parse>;
