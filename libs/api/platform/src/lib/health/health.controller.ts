import { Controller, Get } from '@nestjs/common';

export interface HealthResponse {
  status: 'ok';
}

/** GET /api/health: el proceso responde. Fuera de la versión /v1 (ver CLAUDE.md). */
@Controller('health')
export class HealthController {
  @Get()
  check(): HealthResponse {
    return { status: 'ok' };
  }
}
