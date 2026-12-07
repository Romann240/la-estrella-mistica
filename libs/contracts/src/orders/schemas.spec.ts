import { shippingRateQuery } from '../shipping/query';
import { ShippingQuoteBody } from '../shipping/schemas';
import { withdrawalRequestQuery } from './query';
import {
  AdminTransitionBody,
  CreateOrderBody,
  Dashboard,
  IdempotencyKeyHeaders,
  WithdrawalRequestBody,
} from './schemas';

const line = { variantId: '0193a1b2-0000-7000-8000-000000000001', quantity: 2 };
const address = {
  recipientName: 'Ejemplo · Persona',
  street: 'Calle Ejemplo',
  streetNumber: '123',
  city: 'Ciudad Ejemplo',
  provinceCode: 'AR-B',
  postalCode: '1900',
};

describe('alta del pedido', () => {
  it('R-ORDER-05: el cuerpo no admite montos', () => {
    expect(
      CreateOrderBody.safeParse({ items: [line], delivery: { method: 'pickup' } }).success,
    ).toBe(true);
    expect(
      CreateOrderBody.safeParse({
        items: [{ ...line, unitPriceCents: 1 }],
        delivery: { method: 'pickup' },
      }).success,
    ).toBe(false);
    expect(
      CreateOrderBody.safeParse({ items: [line], delivery: { method: 'pickup' }, totalCents: 1 })
        .success,
    ).toBe(false);
  });

  it('R-ORDER-09: el carrito vacío pasa el esquema (la API responde CART_EMPTY)', () => {
    expect(CreateOrderBody.safeParse({ items: [], delivery: { method: 'pickup' } }).success).toBe(
      true,
    );
  });

  it('con envío la dirección es obligatoria y con retiro no se manda', () => {
    expect(
      CreateOrderBody.safeParse({ items: [line], delivery: { method: 'national_shipping' } })
        .success,
    ).toBe(false);
    const withAddress = CreateOrderBody.parse({
      items: [line],
      delivery: { method: 'local_delivery', address },
    });
    expect(withAddress.delivery).toMatchObject({ saveAsDefault: false });
    expect(
      CreateOrderBody.safeParse({ items: [line], delivery: { method: 'pickup', address } }).success,
    ).toBe(false);
  });

  it('R-ORDER-08: la clave de idempotencia tiene entre 8 y 255 caracteres', () => {
    expect(IdempotencyKeyHeaders.safeParse({ 'idempotency-key': '0193a1b2-aaaa' }).success).toBe(
      true,
    );
    expect(IdempotencyKeyHeaders.safeParse({ 'idempotency-key': 'corta' }).success).toBe(false);
    expect(IdempotencyKeyHeaders.safeParse({}).success).toBe(false);
  });

  it('R-SHIP-02: la cotización pide provincia salvo con retiro', () => {
    expect(ShippingQuoteBody.safeParse({ method: 'pickup', items: [line] }).success).toBe(true);
    expect(
      ShippingQuoteBody.safeParse({ method: 'national_shipping', items: [line] }).success,
    ).toBe(false);
    expect(
      ShippingQuoteBody.safeParse({
        method: 'national_shipping',
        provinceCode: 'AR-X',
        items: [line],
      }).success,
    ).toBe(true);
  });
});

describe('panel de pedidos', () => {
  it('la transición del admin solo lleva a los estados que maneja el admin', () => {
    expect(AdminTransitionBody.parse({ to: 'preparing' })).toEqual({
      to: 'preparing',
      trackingNumber: null,
      note: null,
    });
    expect(AdminTransitionBody.safeParse({ to: 'paid' }).success).toBe(false);
    expect(AdminTransitionBody.safeParse({ to: 'cancelled' }).success).toBe(false);
  });

  it('el dashboard trae todos los estados', () => {
    const ordersByStatus = {
      pending_payment: 1,
      paid: 2,
      preparing: 0,
      shipped: 0,
      ready_for_pickup: 0,
      delivered: 0,
      cancelled: 0,
    };
    const dashboard = {
      ordersByStatus,
      alerts: [],
      lowStockVariants: 0,
      outOfStockVariants: 0,
      pendingWithdrawalRequests: 0,
    };
    expect(Dashboard.safeParse(dashboard).success).toBe(true);
    const { cancelled: _omit, ...missing } = ordersByStatus;
    expect(Dashboard.safeParse({ ...dashboard, ordersByStatus: missing }).success).toBe(false);
  });

  it('R-LEGAL-02: la solicitud de arrepentimiento completa los opcionales', () => {
    expect(
      WithdrawalRequestBody.parse({
        orderCode: 'EM-7K2Q9D',
        fullName: 'Ejemplo',
        email: 'ejemplo@example.com',
      }),
    ).toMatchObject({ phone: null, message: null });
  });

  it('codecs de arrepentimiento y tarifas', () => {
    const value = withdrawalRequestQuery.parse(new URLSearchParams('estado=in_review&pagina=2'));
    expect(withdrawalRequestQuery.serialize(value).toString()).toBe('estado=in_review&pagina=2');
    const rates = shippingRateQuery.parse(
      new URLSearchParams('metodo=0193a1b2-0000-7000-8000-000000000001'),
    );
    expect(shippingRateQuery.serialize(rates).toString()).toBe(
      'metodo=0193a1b2-0000-7000-8000-000000000001',
    );
  });
});
