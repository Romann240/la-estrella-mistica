import { z } from 'zod';
import { TherapyModality } from '../common/enums';
import { Warning } from '../common/errors';
import { Cents, Id, IsoDateTime, LongText, ShortText, Slug } from '../common/primitives';
import { Image } from '../media/schemas';

/**
 * Terapias: se consultan por WhatsApp, sin reserva online (R-THER-01).
 * Nombres, textos y precios reales: A VALIDAR.
 */
export const Modalities = z
  .array(TherapyModality)
  .min(1)
  .refine((values) => new Set(values).size === values.length, 'Hay modalidades repetidas');

export const TherapyCard = z.object({
  slug: Slug,
  name: z.string(),
  summary: z.string(),
  modalities: Modalities,
  durationMinutes: z.int().min(1).nullable(),
  /** Orientativo: no se cobra online. */
  referencePriceCents: Cents.nullable(),
  image: Image.nullable(),
});
export type TherapyCard = z.infer<typeof TherapyCard>;

/** La ficha muestra además el aviso "No reemplaza el tratamiento médico ni psicológico" (R-THER-03, lo pone el front). */
export const TherapyDetail = TherapyCard.extend({ description: z.string() });
export type TherapyDetail = z.infer<typeof TherapyDetail>;

export const AdminTherapy = TherapyDetail.extend({
  id: Id,
  imageAssetId: Id.nullable(),
  position: z.int().min(0),
  active: z.boolean(),
  updatedAt: IsoDateTime,
});
export type AdminTherapy = z.infer<typeof AdminTherapy>;

/** Respuesta del alta y la edición: avisa si la descripción promete resultados de salud (R-THER-02). */
export const AdminTherapyResult = z.object({
  therapy: AdminTherapy,
  warnings: z.array(Warning),
});
export type AdminTherapyResult = z.infer<typeof AdminTherapyResult>;

const therapyFields = {
  slug: Slug,
  name: ShortText,
  summary: z.string().trim().min(1).max(300),
  description: LongText,
  modalities: Modalities,
  durationMinutes: z.int().min(1).max(1_440).nullable(),
  referencePriceCents: Cents.nullable(),
  imageAssetId: Id.nullable(),
  position: z.int().min(0),
  active: z.boolean(),
};

export const CreateTherapyBody = z.strictObject({
  ...therapyFields,
  durationMinutes: therapyFields.durationMinutes.default(null),
  referencePriceCents: therapyFields.referencePriceCents.default(null),
  imageAssetId: therapyFields.imageAssetId.default(null),
  position: therapyFields.position.default(0),
  active: therapyFields.active.default(false),
});
export type CreateTherapyBody = z.input<typeof CreateTherapyBody>;

export const UpdateTherapyBody = z.strictObject(therapyFields).partial();
export type UpdateTherapyBody = z.infer<typeof UpdateTherapyBody>;

/** Palabras que disparan `THERAPY_HEALTH_CLAIM_WARNING` (R-THER-02). */
export const HEALTH_CLAIM_WORDS = ['cura', 'sana', 'trata', 'tratamiento'] as const;

/**
 * Palabras de salud que aparecen en un texto, como palabras enteras y sin distinguir
 * mayúsculas ni tildes. El back la usa para armar la advertencia; el front, para avisar mientras se escribe.
 */
export function findHealthClaims(text: string): string[] {
  const normalized = text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
  const words = new Set(normalized.match(/\p{L}+/gu) ?? []);
  return HEALTH_CLAIM_WORDS.filter((word) => words.has(word));
}
