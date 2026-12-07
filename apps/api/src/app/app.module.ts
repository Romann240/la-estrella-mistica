import { Module } from '@nestjs/common';
import { ApiPlatformModule } from '@estrella/api/platform';

// apps/api solo compone: los módulos de dominio llegan desde libs/api/* a partir del 04.
@Module({
  imports: [ApiPlatformModule],
})
export class AppModule {}
