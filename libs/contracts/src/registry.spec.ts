import { errorCodes } from './common/errors';
import { allEndpoints, endpoints, getEndpoint } from './registry';

describe('registro de endpoints (D1, D9)', () => {
  it('los ids y los pares método + ruta no se repiten', () => {
    const ids = allEndpoints.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    const routes = allEndpoints.map((e) => `${e.endpoint.method} ${e.endpoint.path}`);
    expect(new Set(routes).size).toBe(routes.length);
  });

  it('todo vive bajo /api/v1, con rutas relativas en minúsculas', () => {
    for (const { endpoint } of allEndpoints) {
      expect(endpoint.fullPath.startsWith('/api/v1/')).toBe(true);
      expect(endpoint.path).toMatch(/^[a-z0-9:][a-zA-Z0-9:/.-]*$/);
      expect(endpoint.path.startsWith('/')).toBe(false);
    }
  });

  it('las rutas admin/ exigen sesión de admin, salvo el acceso (admin/auth/*)', () => {
    for (const { id, endpoint } of allEndpoints) {
      const isAdminPath = endpoint.path.startsWith('admin/');
      const isAdminLogin =
        endpoint.path.startsWith('admin/auth/') && endpoint.path !== 'admin/auth/logout';
      if (endpoint.auth === 'admin') expect(isAdminPath, id).toBe(true);
      if (isAdminPath && !isAdminLogin) expect(endpoint.auth, id).toBe('admin');
    }
  });

  it('las rutas del cliente (me, orders) exigen sesión de cliente', () => {
    for (const { id, endpoint } of allEndpoints) {
      if (/^(me|orders)(\/|$)/.test(endpoint.path)) expect(endpoint.auth, id).toBe('customer');
    }
  });

  it('R-AUTH-06: todo endpoint que modifica estado puede responder CSRF_INVALID', () => {
    for (const { id, endpoint } of allEndpoints) {
      if (endpoint.method !== 'GET') expect(endpoint.allErrors, id).toContain('CSRF_INVALID');
    }
  });

  it('los errores declarados son del catálogo y no se repiten', () => {
    for (const { id, endpoint } of allEndpoints) {
      expect(new Set(endpoint.errors).size, id).toBe(endpoint.errors.length);
      for (const code of endpoint.allErrors) expect(errorCodes, id).toContain(code);
    }
  });

  it('cada endpoint tiene un resumen y, si responde JSON, un esquema', () => {
    for (const { id, endpoint } of allEndpoints) {
      expect(endpoint.summary.length, id).toBeGreaterThan(5);
      expect(endpoint.responseKind === 'json', id).toBe(endpoint.response !== null);
      if (endpoint.bodyKind === 'multipart') expect(endpoint.method, id).toBe('POST');
    }
  });

  it('getEndpoint encuentra por id y falla con un id desconocido', () => {
    expect(getEndpoint('orders.create')).toBe(endpoints.orders.create);
    expect(() => getEndpoint('orders.nope' as never)).toThrow(/desconocido/);
  });

  it('cubre los endpoints mínimos de D9', () => {
    const routes = new Set(allEndpoints.map((e) => `${e.endpoint.method} ${e.endpoint.path}`));
    const required = [
      'GET catalog/products',
      'GET catalog/products/:slug',
      'GET catalog/featured',
      'GET catalog/filters',
      'GET therapies',
      'GET therapies/:slug',
      'GET settings/public',
      'POST shipping/quote',
      'GET tracking/:token',
      'POST withdrawal-requests',
      'POST auth/customer/register',
      'POST auth/customer/verify-email',
      'POST auth/customer/resend-code',
      'POST auth/customer/login',
      'POST auth/customer/logout',
      'POST auth/customer/password/forgot',
      'POST auth/customer/password/reset',
      'GET me',
      'PATCH me',
      'DELETE me',
      'PUT me/favorites/:productId',
      'DELETE me/favorites/:productId',
      'GET me/orders',
      'GET me/orders/:code',
      'POST orders',
      'POST admin/auth/request-code',
      'POST admin/auth/verify-code',
      'POST admin/auth/totp/setup',
      'POST admin/auth/totp/verify',
      'POST admin/auth/recovery',
      'POST admin/auth/logout',
      'GET admin/dashboard',
      'GET admin/products/search',
      'GET admin/products/export.csv',
      'PATCH admin/stock/:variantId',
      'GET admin/stock/:variantId/movements',
      'GET admin/stock/movements',
      'GET admin/orders',
      'GET admin/orders/:code',
      'POST admin/orders/:code/transition',
      'POST admin/orders/:code/cancel',
      'POST admin/orders/:code/refund',
      'GET admin/customers',
      'GET admin/customers/:id',
      'GET admin/settings',
      'GET admin/withdrawal-requests',
    ];
    for (const route of required) expect(routes, route).toContain(route);
  });
});
