import { RenderMode, ServerRoute } from '@angular/ssr';

// Render por ruta (contexto v2, sección 7). Las rutas reales llegan con el front.
export const serverRoutes: ServerRoute[] = [
  { path: '', renderMode: RenderMode.Prerender },
  { path: '**', renderMode: RenderMode.Server },
];
