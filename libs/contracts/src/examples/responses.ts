import type { EndpointConfig, EndpointResponse } from '../common/endpoint';
import type { Page } from '../common/pagination';
import { type EndpointGroup, type EndpointId, endpoints } from '../registry';
import {
  exampleAdminCategories,
  exampleAdminIntentions,
  exampleAdminProduct,
  exampleAdminProductListItem,
  exampleCatalogFilters,
  exampleMediaAsset,
  exampleProductCards,
  exampleProductDetail,
  exampleStockLevel,
  exampleStockMovements,
} from './catalog';
import { exampleAt, exampleId } from './ids';
import {
  exampleAbandonedOrder,
  exampleAddress,
  exampleAdminCustomer,
  exampleAdminCustomerSummary,
  exampleAdminMe,
  exampleAdminOrder,
  exampleAdminOrderSummary,
  exampleAdminSettings,
  exampleAdminShippingMethods,
  exampleAdminTherapy,
  exampleCheckoutUrl,
  exampleCustomerOrder,
  exampleDashboard,
  exampleMe,
  examplePendingOrder,
  examplePublicSettings,
  exampleRecoveryCodes,
  exampleShippingMethods,
  exampleShippingRate,
  exampleTherapyCard,
  exampleTherapyDetail,
  exampleTracking,
  exampleWithdrawalRequest,
} from './orders';

type Endpoints = typeof endpoints;
/** Respuesta del endpoint con ese id. */
export type ResponseOf<Id extends EndpointId> =
  Id extends `${infer G extends EndpointGroup}.${infer N}`
    ? N extends keyof Endpoints[G]
      ? Endpoints[G][N] extends EndpointConfig
        ? EndpointResponse<Endpoints[G][N]>
        : never
      : never
    : never;

/** Ids de los endpoints que responden JSON (los demás responden 204, 202 o CSV). */
export type JsonEndpointId = {
  [Id in EndpointId]: ResponseOf<Id> extends void ? never : Id;
}[EndpointId];

function page<T>(items: T[], pageSize: number): Page<T> {
  return { items, page: 1, pageSize, total: items.length };
}

/**
 * Un ejemplo válido de la respuesta de cada endpoint JSON, para los mocks del front
 * (D8). El tipo obliga a que estén todos y a que coincidan con su esquema; un test los
 * valida además con zod.
 */
export const responseExamples: { [Id in JsonEndpointId]: ResponseOf<Id> } = {
  'identity.register': { ...exampleMe, emailVerified: false },
  'identity.verifyEmail': exampleMe,
  'identity.login': exampleMe,

  'adminAuth.verifyCode': { next: 'second_factor' },
  'adminAuth.totpSetup': {
    otpauthUri:
      'otpauth://totp/Ejemplo:admin.ejemplo%40example.com?secret=JBSWY3DPEHPK3PXP&issuer=Ejemplo',
    secret: 'JBSWY3DPEHPK3PXP',
  },
  'adminAuth.totpConfirm': { admin: exampleAdminMe, recoveryCodes: exampleRecoveryCodes },
  'adminAuth.totpVerify': exampleAdminMe,
  'adminAuth.recovery': { ...exampleAdminMe, recoveryCodesLeft: 9 },
  'adminAuth.me': exampleAdminMe,

  'customers.getMe': exampleMe,
  'customers.updateMe': exampleMe,
  'customers.listAddresses': [exampleAddress],
  'customers.createAddress': exampleAddress,
  'customers.updateAddress': exampleAddress,
  'customers.listFavorites': exampleProductCards,
  'customers.adminList': page([exampleAdminCustomerSummary], 50),
  'customers.adminGet': exampleAdminCustomer,

  'catalog.listProducts': page(exampleProductCards, 24),
  'catalog.getProduct': exampleProductDetail,
  'catalog.listFeatured': [exampleProductCards[0]!],
  'catalog.getFilters': exampleCatalogFilters,

  'adminCatalog.searchProducts': page([exampleAdminProductListItem], 50),
  'adminCatalog.getProduct': exampleAdminProduct,
  'adminCatalog.createProduct': exampleAdminProduct,
  'adminCatalog.updateProduct': exampleAdminProduct,
  'adminCatalog.createVariant': exampleAdminProduct,
  'adminCatalog.updateVariant': exampleAdminProduct,
  'adminCatalog.setProductImages': exampleAdminProduct,
  'adminCatalog.listCategories': exampleAdminCategories,
  'adminCatalog.createCategory': exampleAdminCategories[0]!,
  'adminCatalog.getCategory': exampleAdminCategories[0]!,
  'adminCatalog.updateCategory': exampleAdminCategories[0]!,
  'adminCatalog.listIntentions': exampleAdminIntentions,
  'adminCatalog.createIntention': exampleAdminIntentions[0]!,
  'adminCatalog.getIntention': exampleAdminIntentions[0]!,
  'adminCatalog.updateIntention': exampleAdminIntentions[0]!,

  'inventory.update': exampleStockLevel,
  'inventory.listVariantMovements': page(exampleStockMovements, 50),
  'inventory.listMovements': page(exampleStockMovements, 50),

  'orders.create': { order: examplePendingOrder, checkoutUrl: exampleCheckoutUrl },
  'orders.listMine': page(
    [
      {
        code: exampleCustomerOrder.code,
        status: exampleCustomerOrder.status,
        paymentStatus: exampleCustomerOrder.paymentStatus,
        totalCents: exampleCustomerOrder.totalCents,
        itemsCount: 2,
        createdAt: exampleCustomerOrder.createdAt,
      },
    ],
    20,
  ),
  'orders.getMine': exampleCustomerOrder,
  'orders.retryCheckout': { checkoutUrl: exampleCheckoutUrl },
  'orders.abandon': exampleAbandonedOrder,
  'orders.track': exampleTracking,
  'orders.createWithdrawalRequest': { id: exampleId(701), createdAt: exampleAt(60) },
  'orders.dashboard': exampleDashboard,
  'orders.adminList': page([exampleAdminOrderSummary], 50),
  'orders.adminGet': exampleAdminOrder,
  'orders.adminTransition': {
    ...exampleAdminOrder,
    status: 'preparing',
    nextActions: ['mark_shipped', 'cancel'],
  },
  'orders.adminCancel': {
    ...exampleAdminOrder,
    status: 'cancelled',
    cancelReason: 'admin',
    refundPending: true,
    nextActions: ['register_refund'],
    cancelledAt: exampleAt(70),
  },
  'orders.adminRefund': {
    ...exampleAdminOrder,
    status: 'cancelled',
    cancelReason: 'admin',
    nextActions: [],
    cancelledAt: exampleAt(70),
    payment: {
      ...exampleAdminOrder.payment,
      status: 'refunded',
      refundedAt: exampleAt(80),
      refundedBy: { id: exampleAdminMe.id, email: exampleAdminMe.email },
      refundNote: 'Ejemplo · Devuelto desde Mercado Pago',
      refundReference: 'ejemplo-reembolso-1',
    },
  },
  'orders.adminListWithdrawalRequests': page([exampleWithdrawalRequest], 50),
  'orders.adminUpdateWithdrawalRequest': { ...exampleWithdrawalRequest, status: 'in_review' },

  'shipping.quote': { method: exampleShippingMethods[1]!, shippingCents: 200_000 },
  'shipping.adminListMethods': exampleAdminShippingMethods,
  'shipping.adminUpdateMethod': exampleAdminShippingMethods[1]!,
  'shipping.adminListRates': [exampleShippingRate],
  'shipping.adminUpsertRate': exampleShippingRate,

  'therapies.list': [exampleTherapyCard],
  'therapies.get': exampleTherapyDetail,
  'adminTherapies.list': [exampleAdminTherapy],
  'adminTherapies.create': {
    therapy: { ...exampleAdminTherapy, description: 'Ejemplo · Esta terapia sana.' },
    warnings: [{ code: 'THERAPY_HEALTH_CLAIM_WARNING', words: ['sana'] }],
  },
  'adminTherapies.get': exampleAdminTherapy,
  'adminTherapies.update': { therapy: exampleAdminTherapy, warnings: [] },

  'media.upload': exampleMediaAsset,

  'settings.getPublic': examplePublicSettings,
  'settings.adminList': exampleAdminSettings,
  'settings.adminUpdate': exampleAdminSettings[4]!,
};
