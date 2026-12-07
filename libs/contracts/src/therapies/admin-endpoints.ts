import { z } from 'zod';
import { defineEndpoint } from '../common/endpoint';
import { Id } from '../common/primitives';
import { AdminTherapy, AdminTherapyResult, CreateTherapyBody, UpdateTherapyBody } from './schemas';

const idParams = z.object({ id: Id });

/** Terapias en el panel. No se borran: se desactivan. El alta y la edición devuelven advertencias (R-THER-02). */
export const adminTherapiesEndpoints = {
  list: defineEndpoint({
    method: 'GET',
    path: 'admin/therapies',
    summary: 'Terapias, activas e inactivas, en orden',
    auth: 'admin',
    response: z.array(AdminTherapy),
    errors: [],
  }),
  create: defineEndpoint({
    method: 'POST',
    path: 'admin/therapies',
    summary: 'Alta de una terapia; avisa si la descripción promete resultados de salud',
    auth: 'admin',
    body: CreateTherapyBody,
    response: AdminTherapyResult,
    successStatus: 201,
    errors: ['SLUG_TAKEN'],
  }),
  get: defineEndpoint({
    method: 'GET',
    path: 'admin/therapies/:id',
    summary: 'Una terapia',
    auth: 'admin',
    params: idParams,
    response: AdminTherapy,
    errors: ['NOT_FOUND'],
  }),
  update: defineEndpoint({
    method: 'PATCH',
    path: 'admin/therapies/:id',
    summary:
      'Cambia una terapia o la desactiva; avisa si la descripción promete resultados de salud',
    auth: 'admin',
    params: idParams,
    body: UpdateTherapyBody,
    response: AdminTherapyResult,
    errors: ['NOT_FOUND', 'SLUG_TAKEN'],
  }),
};
