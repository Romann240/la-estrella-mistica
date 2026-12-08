import { AccountDeletionGuard } from '@estrella/api/customers';
import { Global, Module } from '@nestjs/common';
import { OrdersAccountDeletionGuard } from './account-deletion.guard';

/**
 * Módulo orders. Por ahora solo aporta el puerto de la baja de customers (04); los pedidos
 * llegan en el 06. Es global para que customers reciba el puerto sin importar orders.
 */
@Global()
@Module({
  providers: [{ provide: AccountDeletionGuard, useClass: OrdersAccountDeletionGuard }],
  exports: [AccountDeletionGuard],
})
export class ApiOrdersModule {}
