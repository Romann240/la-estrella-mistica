import { ApiIdentityModule } from '@estrella/api/identity';
import { Module } from '@nestjs/common';
import { CustomerAuthService } from './customer-auth.service';
import { CustomerAuthController, MeController } from './customers.controller';
import { CustomersService } from './customers.service';

/**
 * Módulo customers (ADR 0007): perfil, direcciones y los flujos de acceso del cliente, sobre
 * la API pública de identity. Los favoritos llegan en el 05 y el panel de clientes cuando
 * exista orders.
 */
@Module({
  imports: [ApiIdentityModule],
  controllers: [CustomerAuthController, MeController],
  providers: [CustomersService, CustomerAuthService],
  exports: [CustomersService],
})
export class ApiCustomersModule {}
