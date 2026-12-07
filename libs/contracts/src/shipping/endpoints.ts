import { z } from 'zod';
import { defineEndpoint } from '../common/endpoint';
import { Id, ProvinceCode } from '../common/primitives';
import { shippingRateQuery } from './query';
import {
  AdminShippingMethod,
  ShippingQuote,
  ShippingQuoteBody,
  ShippingRate,
  UpdateShippingMethodBody,
  UpsertShippingRateBody,
} from './schemas';

const rateParams = z.object({ methodId: Id, zoneCode: ProvinceCode });

export const shippingEndpoints = {
  quote: defineEndpoint({
    method: 'POST',
    path: 'shipping/quote',
    summary: 'Cotiza el envío del carrito para un método y una provincia (R-SHIP-02)',
    auth: 'public',
    body: ShippingQuoteBody,
    response: ShippingQuote,
    errors: [
      'SHIPPING_NOT_CONFIGURED',
      'SHIPPING_ZONE_NOT_COVERED',
      'SHIPPING_METHOD_UNAVAILABLE',
      'PICKUP_ONLY_PRODUCT',
      'PRODUCT_NOT_AVAILABLE',
      'VARIANT_NOT_AVAILABLE',
    ],
  }),
  adminListMethods: defineEndpoint({
    method: 'GET',
    path: 'admin/shipping/methods',
    summary: 'Métodos de entrega con la cantidad de tarifas cargadas',
    auth: 'admin',
    response: z.array(AdminShippingMethod),
    errors: [],
  }),
  adminUpdateMethod: defineEndpoint({
    method: 'PATCH',
    path: 'admin/shipping/methods/:id',
    summary: 'Activa o desactiva un método y cambia su nombre, descripción u orden (R-SHIP-06)',
    auth: 'admin',
    params: z.object({ id: Id }),
    body: UpdateShippingMethodBody,
    response: AdminShippingMethod,
    errors: ['NOT_FOUND'],
  }),
  adminListRates: defineEndpoint({
    method: 'GET',
    path: 'admin/shipping/rates',
    summary: 'Tarifas por método y provincia',
    auth: 'admin',
    query: shippingRateQuery.schema,
    response: z.array(ShippingRate),
    errors: [],
  }),
  adminUpsertRate: defineEndpoint({
    method: 'PUT',
    path: 'admin/shipping/methods/:methodId/rates/:zoneCode',
    summary: 'Carga o cambia la tarifa de un método en una provincia (el retiro no tiene tarifas)',
    auth: 'admin',
    params: rateParams,
    body: UpsertShippingRateBody,
    response: ShippingRate,
    errors: ['NOT_FOUND'],
  }),
  adminDeleteRate: defineEndpoint({
    method: 'DELETE',
    path: 'admin/shipping/methods/:methodId/rates/:zoneCode',
    summary: 'Borra la tarifa de un método en una provincia',
    auth: 'admin',
    params: rateParams,
    response: null,
    responseKind: 'empty',
    errors: ['NOT_FOUND'],
  }),
};
