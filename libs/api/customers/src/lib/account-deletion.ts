/**
 * Puerto de la baja de la cuenta (R-CUST-04): customers pregunta si el cliente tiene pedidos
 * en curso, y el módulo orders aporta la implementación. Así customers no depende de orders
 * (orders sí depende de customers) y no hay ciclo.
 */
export abstract class AccountDeletionGuard {
  /** `true` si el cliente tiene pedidos que todavía no terminaron. */
  abstract hasOrdersInProgress(customerId: string): Promise<boolean>;
}
