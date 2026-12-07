import { z } from 'zod';
import { Email, IsoDateTime, ShortText } from '../common/primitives';
import { PublicShippingMethod } from '../shipping/schemas';

/**
 * Configuración editable desde el panel (`settings_settings`, R-SET-01 y R-SET-02).
 * Un valor A VALIDAR se guarda como `null`: por eso esas claves son `nullable`.
 */

/** Datos del comercio que exige la normativa (A VALIDAR). */
export const StoreLegal = z.strictObject({
  businessName: ShortText,
  /** CUIT con guiones: `20-12345678-9`. */
  taxId: z.string().regex(/^\d{2}-\d{8}-\d$/),
  address: ShortText,
  email: Email,
});
export type StoreLegal = z.infer<typeof StoreLegal>;

export const settingSchemas = {
  'store.name': z.string().trim().min(1).max(80),
  /** WhatsApp en formato internacional E.164 (`+5491112345678`). A VALIDAR. */
  'store.whatsapp': z
    .string()
    .regex(/^\+[1-9]\d{7,14}$/)
    .nullable(),
  'store.legal': StoreLegal.nullable(),
  /** Duración de la reserva y de la preferencia de pago (R-STOCK-11). Los topes son guardas técnicas. */
  'inventory.reservation_minutes': z.int().min(1).max(1_440),
  /** Umbral de "poco stock" (R-STOCK-18). A VALIDAR. */
  'inventory.low_stock_threshold': z.int().min(0).max(10_000).nullable(),
} as const;

export type SettingKey = keyof typeof settingSchemas;
export const settingKeys = Object.keys(settingSchemas) as [SettingKey, ...SettingKey[]];
export const SettingKey = z.enum(settingKeys);
export type SettingValue<K extends SettingKey> = z.infer<(typeof settingSchemas)[K]>;

/** Claves que se ven en `settings/public` (R-SET-03). */
export const publicSettingKeys = [
  'store.name',
  'store.whatsapp',
  'store.legal',
  'inventory.low_stock_threshold',
] as const satisfies readonly SettingKey[];

export function isSettingKey(value: string): value is SettingKey {
  return SettingKey.safeParse(value).success;
}

/** Valida el valor de una clave; para una clave desconocida, la API responde `SETTING_KEY_UNKNOWN`. */
export function parseSettingValue<K extends SettingKey>(key: K, value: unknown): SettingValue<K> {
  return settingSchemas[key].parse(value) as SettingValue<K>;
}

/** `GET settings/public`. Lo que falta configurar viaja en `null`, y el front decide qué mostrar. */
export const PublicSettings = z.object({
  storeName: settingSchemas['store.name'],
  whatsapp: settingSchemas['store.whatsapp'],
  legal: settingSchemas['store.legal'],
  lowStockThreshold: settingSchemas['inventory.low_stock_threshold'],
  /** Métodos de entrega activos, en orden (salen de `shipping_methods`). */
  shippingMethods: z.array(PublicShippingMethod),
});
export type PublicSettings = z.infer<typeof PublicSettings>;

function adminSettingFor<K extends SettingKey>(key: K) {
  return z.object({
    key: z.literal(key),
    value: settingSchemas[key],
    public: z.boolean(),
    updatedAt: IsoDateTime.nullable(),
  });
}

/** Una clave con su valor, en el panel. */
export const AdminSetting = z.discriminatedUnion(
  'key',
  settingKeys.map((key) => adminSettingFor(key)) as unknown as [
    ReturnType<typeof adminSettingFor<SettingKey>>,
    ...ReturnType<typeof adminSettingFor<SettingKey>>[],
  ],
);
export type AdminSetting = z.infer<typeof AdminSetting>;

/** `PUT admin/settings/:key`: el valor se valida con `parseSettingValue` según la clave. */
export const UpdateSettingBody = z.strictObject({ value: z.unknown() });
export type UpdateSettingBody = z.infer<typeof UpdateSettingBody>;
