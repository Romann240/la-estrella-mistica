import { z } from 'zod';
import { ShippingMethodKind } from '../common/enums';
import { Cents, Id, IsoDateTime, ProvinceCode, Quantity, ShortText } from '../common/primitives';

/** Método de entrega habilitado, como lo ve la tienda (sale en `settings/public`). Nombres y textos: A VALIDAR. */
export const PublicShippingMethod = z.object({
  kind: ShippingMethodKind,
  name: z.string(),
  description: z.string().nullable(),
});
export type PublicShippingMethod = z.infer<typeof PublicShippingMethod>;

/** Línea del carrito: lo único que manda el cliente es la variante y la cantidad (R-ORDER-05). */
export const CartLine = z.strictObject({ variantId: Id, quantity: Quantity });
export type CartLine = z.infer<typeof CartLine>;

/** `POST shipping/quote`: la provincia es obligatoria salvo con retiro (R-SHIP-02). */
export const ShippingQuoteBody = z.discriminatedUnion('method', [
  z.strictObject({ method: z.literal('pickup'), items: z.array(CartLine).max(100) }),
  z.strictObject({
    method: z.enum(['local_delivery', 'national_shipping']),
    provinceCode: ProvinceCode,
    items: z.array(CartLine).max(100),
  }),
]);
export type ShippingQuoteBody = z.infer<typeof ShippingQuoteBody>;

export const ShippingQuote = z.object({
  method: PublicShippingMethod,
  shippingCents: Cents,
});
export type ShippingQuote = z.infer<typeof ShippingQuote>;

/** Método de entrega en el panel (R-SHIP-06). */
export const AdminShippingMethod = z.object({
  id: Id,
  kind: ShippingMethodKind,
  name: z.string(),
  description: z.string().nullable(),
  active: z.boolean(),
  position: z.int().min(0),
  ratesCount: z.int().min(0),
  updatedAt: IsoDateTime,
});
export type AdminShippingMethod = z.infer<typeof AdminShippingMethod>;

export const UpdateShippingMethodBody = z
  .strictObject({
    name: ShortText,
    description: z.string().trim().max(2_000).nullable(),
    active: z.boolean(),
    position: z.int().min(0),
  })
  .partial();
export type UpdateShippingMethodBody = z.infer<typeof UpdateShippingMethodBody>;

/** Tarifa: costo de un método en una provincia. Se identifica por método y provincia. Valores: A VALIDAR. */
export const ShippingRate = z.object({
  methodId: Id,
  methodKind: ShippingMethodKind,
  zoneCode: ProvinceCode,
  costCents: Cents,
  active: z.boolean(),
  updatedAt: IsoDateTime,
});
export type ShippingRate = z.infer<typeof ShippingRate>;

export const UpsertShippingRateBody = z.strictObject({ costCents: Cents, active: z.boolean() });
export type UpsertShippingRateBody = z.infer<typeof UpsertShippingRateBody>;
