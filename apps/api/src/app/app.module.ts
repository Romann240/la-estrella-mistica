import { ApiPlatformModule } from '@estrella/api/platform';
import { Module } from '@nestjs/common';

// apps/api solo compone: la plataforma y los módulos de libs/api/*.
@Module({
  imports: [ApiPlatformModule.forRoot()],
})
export class AppModule {}
