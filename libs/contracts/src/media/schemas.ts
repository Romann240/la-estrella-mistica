import { z } from 'zod';
import { Id, IsoDateTime } from '../common/primitives';

/** Formatos que se aceptan al subir (`MEDIA_TYPE_NOT_ALLOWED`). El tope de tamaño: A COMPLETAR EN EL 05. */
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const ImageContentType = z.enum(ALLOWED_IMAGE_TYPES);

/** Versión redimensionada (WebP o AVIF) para armar el `srcset`. */
export const ImageRendition = z.object({
  width: z.int().min(1),
  url: z.url(),
});
export type ImageRendition = z.infer<typeof ImageRendition>;

/** Imagen lista para mostrar. */
export const Image = z.object({
  url: z.url(),
  altText: z.string(),
  width: z.int().min(1),
  height: z.int().min(1),
  renditions: z.array(ImageRendition),
});
export type Image = z.infer<typeof Image>;

/** Archivo subido al almacenamiento (`media_assets`). */
export const MediaAsset = z.object({
  id: Id,
  url: z.url(),
  contentType: ImageContentType,
  byteSize: z.int().min(1),
  width: z.int().min(1),
  height: z.int().min(1),
  renditions: z.array(ImageRendition),
  createdAt: IsoDateTime,
});
export type MediaAsset = z.infer<typeof MediaAsset>;

/** `POST admin/media` (multipart/form-data): el campo `file` con la imagen. */
export const UploadMediaBody = z.object({
  file: z.custom<Blob>((value) => typeof Blob !== 'undefined' && value instanceof Blob, {
    message: 'Falta el archivo',
  }),
});
export type UploadMediaBody = z.infer<typeof UploadMediaBody>;
