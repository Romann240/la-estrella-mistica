import { ApiCustomersModule } from '@estrella/api/customers';
import { ApiIdentityModule } from '@estrella/api/identity';
import { ApiOrdersModule } from '@estrella/api/orders';
import { ApiPlatformModule } from '@estrella/api/platform';
import { Module } from '@nestjs/common';

// apps/api solo compone: la plataforma y los módulos de libs/api/*.
@Module({
  imports: [ApiPlatformModule.forRoot(), ApiIdentityModule, ApiCustomersModule, ApiOrdersModule],
})
export class AppModule {}
