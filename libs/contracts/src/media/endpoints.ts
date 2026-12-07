import { defineEndpoint } from '../common/endpoint';
import { MediaAsset, UploadMediaBody } from './schemas';

/** Imágenes: se suben una vez y después se usan en productos, categorías y terapias por su id. */
export const mediaEndpoints = {
  upload: defineEndpoint({
    method: 'POST',
    path: 'admin/media',
    summary:
      'Sube una imagen JPG, PNG o WebP (multipart, campo file) y genera sus versiones redimensionadas',
    auth: 'admin',
    body: UploadMediaBody,
    bodyKind: 'multipart',
    response: MediaAsset,
    successStatus: 201,
    errors: ['MEDIA_TYPE_NOT_ALLOWED', 'MEDIA_TOO_LARGE'],
  }),
};
