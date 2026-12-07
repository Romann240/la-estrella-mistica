import { z } from 'zod';
import { OrderStatus, PaymentStatus } from '../common/enums';
import {
  Cents,
  Email,
  Id,
  IsoDateTime,
  Phone,
  ProvinceCode,
  ShortText,
} from '../common/primitives';

/** Código postal argentino: 4 dígitos o CPA (`C1425ABC`). */
export const PostalCode = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]?\d{4}[A-Z]{0,3}$/);

const addressFields = {
  recipientName: ShortText,
  street: ShortText,
  streetNumber: z.string().trim().min(1).max(20),
  /** Piso y departamento. */
  unit: z.string().trim().max(40).nullable(),
  city: ShortText,
  provinceCode: ProvinceCode,
  postalCode: PostalCode,
  /** Indicaciones para la entrega. */
  notes: z.string().trim().max(500).nullable(),
};

/** Dirección que manda el cliente (también va dentro del pedido, como copia, R-ORDER-07). */
export const AddressInput = z.strictObject({
  ...addressFields,
  unit: addressFields.unit.default(null),
  notes: addressFields.notes.default(null),
});
export type AddressInput = z.input<typeof AddressInput>;

/** Dirección tal como queda guardada en un pedido. */
export const AddressSnapshot = z.object(addressFields);
export type AddressSnapshot = z.infer<typeof AddressSnapshot>;

/** Dirección guardada en la cuenta (R-CUST-02). */
export const Address = AddressSnapshot.extend({ id: Id, isDefault: z.boolean() });
export type Address = z.infer<typeof Address>;

export const CreateAddressBody = AddressInput.extend({ isDefault: z.boolean().default(false) });
export type CreateAddressBody = z.input<typeof CreateAddressBody>;

export const UpdateAddressBody = z
  .strictObject({ ...addressFields, isDefault: z.boolean() })
  .partial();
export type UpdateAddressBody = z.infer<typeof UpdateAddressBody>;

/** La cuenta del cliente con sesión (`GET me`). */
export const Me = z.object({
  id: Id,
  email: Email,
  /** Hace falta para comprar (R-ORDER-04). */
  emailVerified: z.boolean(),
  fullName: z.string(),
  phone: z.string(),
  defaultAddress: Address.nullable(),
  createdAt: IsoDateTime,
});
export type Me = z.infer<typeof Me>;

export const UpdateMeBody = z.strictObject({ fullName: ShortText, phone: Phone }).partial();
export type UpdateMeBody = z.infer<typeof UpdateMeBody>;

/** Cliente en el listado del panel. */
export const AdminCustomerSummary = z.object({
  id: Id,
  fullName: z.string(),
  email: Email,
  emailVerified: z.boolean(),
  phone: z.string(),
  ordersCount: z.int().min(0),
  createdAt: IsoDateTime,
  /** Baja de la cuenta (R-CUST-04): el perfil queda anonimizado. */
  deletedAt: IsoDateTime.nullable(),
});
export type AdminCustomerSummary = z.infer<typeof AdminCustomerSummary>;

/** Ficha del cliente en el panel, con sus direcciones y sus últimos pedidos. */
export const AdminCustomer = AdminCustomerSummary.extend({
  addresses: z.array(Address),
  recentOrders: z.array(
    z.object({
      code: z.string(),
      status: OrderStatus,
      paymentStatus: PaymentStatus,
      totalCents: Cents,
      createdAt: IsoDateTime,
    }),
  ),
});
export type AdminCustomer = z.infer<typeof AdminCustomer>;
