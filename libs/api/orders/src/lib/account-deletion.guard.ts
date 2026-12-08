import { DATABASE, type Database } from '@estrella/api/db';
import { AccountDeletionGuard } from '@estrella/api/customers';
import { Inject, Injectable } from '@nestjs/common';
import { and, eq, notInArray } from 'drizzle-orm';
import { ordersOrders } from '../schema';

/** Estados en los que el pedido ya terminó (R-ORDER-18). */
const FINISHED = ['delivered', 'cancelled'] as const;

/**
 * Implementación de orders del puerto de la baja (R-CUST-04): un pedido que no está entregado
 * ni cancelado está en curso. El reembolso pendiente (cancelado con pago aprobado) no frena la
 * baja: la devolución es responsabilidad de la tienda.
 */
@Injectable()
export class OrdersAccountDeletionGuard extends AccountDeletionGuard {
  constructor(@Inject(DATABASE) private readonly db: Database) {
    super();
  }

  async hasOrdersInProgress(customerId: string): Promise<boolean> {
    const rows = await this.db
      .select({ id: ordersOrders.id })
      .from(ordersOrders)
      .where(
        and(
          eq(ordersOrders.customerId, customerId),
          notInArray(ordersOrders.status, [...FINISHED]),
        ),
      )
      .limit(1);
    return rows.length > 0;
  }
}
