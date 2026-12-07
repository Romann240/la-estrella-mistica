/**
 * Fixtures de cuentas, pedidos, envíos, terapias y configuración. Todo es de ejemplo:
 * emails de example.com, URLs de example.invalid y montos redondos.
 */
import type { Address, AdminCustomer, AdminCustomerSummary, Me } from '../customers/schemas';
import type { AdminMe } from '../identity/schemas';
import type {
  AdminOrder,
  AdminOrderSummary,
  AdminWithdrawalRequest,
  CustomerOrder,
  Dashboard,
  Tracking,
} from '../orders/schemas';
import type { AdminSetting, PublicSettings } from '../settings/schemas';
import type { AdminShippingMethod, PublicShippingMethod, ShippingRate } from '../shipping/schemas';
import type { AdminTherapy, TherapyCard, TherapyDetail } from '../therapies/schemas';
import { exampleImage, exampleProductDetail } from './catalog';
import { exampleAt, exampleId } from './ids';

export const exampleAddress: Address = {
  id: exampleId(601),
  recipientName: 'Persona Ejemplo',
  street: 'Calle Ejemplo',
  streetNumber: '123',
  unit: null,
  city: 'Ciudad Ejemplo',
  provinceCode: 'AR-B',
  postalCode: 'B1900ABC',
  notes: null,
  isDefault: true,
};

export const exampleMe: Me = {
  id: exampleId(2),
  email: 'cliente.ejemplo@example.com',
  emailVerified: true,
  fullName: 'Persona Ejemplo',
  phone: '+54 11 0000-0000',
  defaultAddress: exampleAddress,
  createdAt: exampleAt(0),
};

export const exampleAdminMe: AdminMe = {
  id: exampleId(1),
  email: 'admin.ejemplo@example.com',
  totpEnabled: true,
  recoveryCodesLeft: 10,
};

export const exampleRecoveryCodes = Array.from(
  { length: 10 },
  (_, i) => `EJEMPLO-${String(i).padStart(4, '0')}`,
);

export const exampleShippingMethods: PublicShippingMethod[] = [
  { kind: 'pickup', name: 'Retiro (ejemplo)', description: 'Ejemplo · Horarios A VALIDAR' },
  { kind: 'local_delivery', name: 'Envío local (ejemplo)', description: null },
  { kind: 'national_shipping', name: 'Correo (ejemplo)', description: null },
];

const { id: _addressId, isDefault: _isDefault, ...addressSnapshot } = exampleAddress;
const lavanda = exampleProductDetail.variants[0]!;

export const exampleCustomerOrder: CustomerOrder = {
  code: 'EM-7K2Q9D',
  status: 'paid',
  cancelReason: null,
  paymentStatus: 'approved',
  shippingMethod: { kind: 'local_delivery', name: 'Envío local (ejemplo)' },
  shippingAddress: addressSnapshot,
  items: [
    {
      productId: exampleProductDetail.id,
      productName: exampleProductDetail.name,
      variantLabel: lavanda.label,
      sku: 'EJEMPLO-002',
      unitPriceCents: 500_000,
      quantity: 2,
      lineTotalCents: 1_000_000,
    },
  ],
  subtotalCents: 1_000_000,
  shippingCents: 200_000,
  totalCents: 1_200_000,
  currency: 'ARS',
  trackingToken: 'EjemploTokenDeSeguimi0',
  trackingNumber: null,
  createdAt: exampleAt(20),
  expiresAt: exampleAt(50),
  paidAt: exampleAt(25),
  shippedAt: null,
  deliveredAt: null,
  cancelledAt: null,
  history: [
    { status: 'pending_payment', at: exampleAt(20) },
    { status: 'paid', at: exampleAt(25) },
  ],
};

export const examplePendingOrder: CustomerOrder = {
  ...exampleCustomerOrder,
  status: 'pending_payment',
  paymentStatus: 'pending',
  paidAt: null,
  history: [{ status: 'pending_payment', at: exampleAt(20) }],
};

export const exampleAbandonedOrder: CustomerOrder = {
  ...examplePendingOrder,
  status: 'cancelled',
  cancelReason: 'abandoned',
  cancelledAt: exampleAt(30),
  history: [...examplePendingOrder.history, { status: 'cancelled', at: exampleAt(30) }],
};

export const exampleCheckoutUrl = 'https://example.invalid/checkout/pref-ejemplo';

export const exampleTracking: Tracking = {
  code: exampleCustomerOrder.code,
  status: exampleCustomerOrder.status,
  shippingMethodKind: 'local_delivery',
  trackingNumber: null,
  history: exampleCustomerOrder.history,
};

export const exampleAdminOrderSummary: AdminOrderSummary = {
  code: exampleCustomerOrder.code,
  status: 'paid',
  cancelReason: null,
  paymentStatus: 'approved',
  refundPending: false,
  customerName: exampleMe.fullName,
  customerEmail: exampleMe.email,
  shippingMethodKind: 'local_delivery',
  totalCents: exampleCustomerOrder.totalCents,
  itemsCount: 2,
  createdAt: exampleCustomerOrder.createdAt,
};

const {
  trackingToken: _token,
  history: _history,
  paymentStatus: _paymentStatus,
  ...orderCore
} = exampleCustomerOrder;

export const exampleAdminOrder: AdminOrder = {
  ...orderCore,
  refundPending: false,
  nextActions: ['start_preparing', 'cancel'],
  customer: {
    id: exampleMe.id,
    fullName: exampleMe.fullName,
    email: exampleMe.email,
    phone: exampleMe.phone,
  },
  payment: {
    status: 'approved',
    provider: 'mercadopago',
    providerPaymentId: 'ejemplo-123',
    providerStatus: 'approved',
    providerStatusDetail: 'accredited',
    amountCents: 1_200_000,
    currency: 'ARS',
    approvedAt: exampleAt(25),
    refundedAt: null,
    refundedBy: null,
    refundNote: null,
    refundReference: null,
  },
  history: [
    {
      fromStatus: null,
      toStatus: 'pending_payment',
      cancelReason: null,
      actorType: 'customer',
      actor: { id: exampleMe.id, email: exampleMe.email },
      note: null,
      at: exampleAt(20),
    },
    {
      fromStatus: 'pending_payment',
      toStatus: 'paid',
      cancelReason: null,
      actorType: 'system',
      actor: null,
      note: null,
      at: exampleAt(25),
    },
  ],
};

export const exampleDashboard: Dashboard = {
  ordersByStatus: {
    pending_payment: 1,
    paid: 1,
    preparing: 0,
    shipped: 0,
    ready_for_pickup: 0,
    delivered: 0,
    cancelled: 1,
  },
  alerts: [{ kind: 'refund_pending', orderCode: 'EM-3M4N5P', at: exampleAt(40) }],
  lowStockVariants: 1,
  outOfStockVariants: 1,
  pendingWithdrawalRequests: 1,
};

export const exampleWithdrawalRequest: AdminWithdrawalRequest = {
  id: exampleId(701),
  orderCode: 'EM-7K2Q9D',
  matchedOrderCode: 'EM-7K2Q9D',
  fullName: 'Persona Ejemplo',
  email: 'cliente.ejemplo@example.com',
  phone: null,
  message: 'Ejemplo · Quiero arrepentirme de la compra.',
  status: 'received',
  createdAt: exampleAt(60),
  resolvedAt: null,
};

export const exampleAdminCustomerSummary: AdminCustomerSummary = {
  id: exampleMe.id,
  fullName: exampleMe.fullName,
  email: exampleMe.email,
  emailVerified: true,
  phone: exampleMe.phone,
  ordersCount: 1,
  createdAt: exampleMe.createdAt,
  deletedAt: null,
};

export const exampleAdminCustomer: AdminCustomer = {
  ...exampleAdminCustomerSummary,
  addresses: [exampleAddress],
  recentOrders: [
    {
      code: exampleCustomerOrder.code,
      status: exampleCustomerOrder.status,
      paymentStatus: exampleCustomerOrder.paymentStatus,
      totalCents: exampleCustomerOrder.totalCents,
      createdAt: exampleCustomerOrder.createdAt,
    },
  ],
};

export const exampleAdminShippingMethods: AdminShippingMethod[] = exampleShippingMethods.map(
  (method, position) => ({
    id: exampleId(801 + position),
    ...method,
    active: true,
    position,
    ratesCount: method.kind === 'pickup' ? 0 : 1,
    updatedAt: exampleAt(1),
  }),
);

export const exampleShippingRate: ShippingRate = {
  methodId: exampleId(802),
  methodKind: 'local_delivery',
  zoneCode: 'AR-B',
  costCents: 200_000,
  active: true,
  updatedAt: exampleAt(1),
};

export const exampleTherapyCard: TherapyCard = {
  slug: 'terapia-ejemplo',
  name: 'Terapia ejemplo',
  summary: 'Ejemplo · Resumen de la terapia.',
  modalities: ['in_person', 'remote'],
  durationMinutes: 60,
  referencePriceCents: 2_000_000,
  image: exampleImage('terapia-ejemplo', 'Ejemplo · Terapia'),
};

export const exampleTherapyDetail: TherapyDetail = {
  ...exampleTherapyCard,
  description: 'Ejemplo · Descripción de la terapia, sin promesas de salud.',
};

export const exampleAdminTherapy: AdminTherapy = {
  ...exampleTherapyDetail,
  id: exampleId(901),
  imageAssetId: exampleId(403),
  position: 0,
  active: true,
  updatedAt: exampleAt(2),
};

export const examplePublicSettings: PublicSettings = {
  storeName: 'La Estrella Mística',
  whatsapp: null,
  legal: null,
  lowStockThreshold: 3,
  shippingMethods: exampleShippingMethods,
};

export const exampleAdminSettings: AdminSetting[] = [
  { key: 'store.name', value: 'La Estrella Mística', public: true, updatedAt: null },
  { key: 'store.whatsapp', value: null, public: true, updatedAt: null },
  { key: 'store.legal', value: null, public: true, updatedAt: null },
  { key: 'inventory.reservation_minutes', value: 30, public: false, updatedAt: null },
  { key: 'inventory.low_stock_threshold', value: 3, public: true, updatedAt: exampleAt(3) },
];
