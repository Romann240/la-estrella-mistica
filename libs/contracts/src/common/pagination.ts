import { z } from 'zod';

/** Página de resultados. `page` empieza en 1; el tamaño lo fija el servidor por endpoint. */
export function pageOf<T extends z.ZodType>(item: T) {
  return z.object({
    items: z.array(item),
    page: z.int().min(1),
    pageSize: z.int().min(1),
    total: z.int().min(0),
  });
}

export interface Page<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}

/** Tamaños de página fijos (decisión del 03A): la URL no cambia de forma. */
export const PAGE_SIZE = {
  catalog: 24,
  admin: 50,
  customer: 20,
} as const;

/** Número de página en la query (`pagina`), desde 1. */
export const PageNumber = z.coerce.number().int().min(1).max(10_000);
