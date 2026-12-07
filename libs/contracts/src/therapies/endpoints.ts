import { z } from 'zod';
import { defineEndpoint } from '../common/endpoint';
import { Slug } from '../common/primitives';
import { TherapyCard, TherapyDetail } from './schemas';

/** Terapias públicas: solo las activas, en orden. */
export const therapiesEndpoints = {
  list: defineEndpoint({
    method: 'GET',
    path: 'therapies',
    summary: 'Terapias activas, en orden',
    auth: 'public',
    response: z.array(TherapyCard),
    errors: [],
  }),
  get: defineEndpoint({
    method: 'GET',
    path: 'therapies/:slug',
    summary: 'Ficha de una terapia (la consulta es por WhatsApp, R-THER-01)',
    auth: 'public',
    params: z.object({ slug: Slug }),
    response: TherapyDetail,
    errors: ['NOT_FOUND'],
  }),
};
