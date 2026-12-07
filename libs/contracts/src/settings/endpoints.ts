import { z } from 'zod';
import { defineEndpoint } from '../common/endpoint';
import { AdminSetting, PublicSettings, UpdateSettingBody } from './schemas';

export const settingsEndpoints = {
  getPublic: defineEndpoint({
    method: 'GET',
    path: 'settings/public',
    summary:
      'Configuración pública de la tienda (nombre, WhatsApp, datos del comercio, umbral de poco stock y métodos de entrega)',
    auth: 'public',
    response: PublicSettings,
    errors: [],
  }),
  adminList: defineEndpoint({
    method: 'GET',
    path: 'admin/settings',
    summary: 'Todas las claves de configuración con su valor',
    auth: 'admin',
    response: z.array(AdminSetting),
    errors: [],
  }),
  adminUpdate: defineEndpoint({
    method: 'PUT',
    path: 'admin/settings/:key',
    summary: 'Cambia el valor de una clave (queda en la auditoría)',
    auth: 'admin',
    // La clave no se restringe al enum: una desconocida responde SETTING_KEY_UNKNOWN (R-SET-02).
    params: z.object({ key: z.string().min(1).max(100) }),
    body: UpdateSettingBody,
    response: AdminSetting,
    errors: ['SETTING_KEY_UNKNOWN'],
  }),
};
