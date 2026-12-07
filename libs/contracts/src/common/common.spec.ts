import { z } from 'zod';
import {
  buildPath,
  Cents,
  commonErrorsFor,
  defineEndpoint,
  errorCatalog,
  errorCodes,
  errorHttpStatus,
  isErrorCode,
  OrderCode,
  pageOf,
  Problem,
  problemSchemas,
  ProvinceCode,
  searchParamsToRecord,
  Slug,
  TrackingToken,
} from './index';

describe('primitivos', () => {
  it('Cents acepta enteros no negativos seguros y rechaza el resto', () => {
    expect(Cents.parse(0)).toBe(0);
    expect(Cents.parse(Number.MAX_SAFE_INTEGER)).toBe(Number.MAX_SAFE_INTEGER);
    for (const value of [-1, 1.5, Number.MAX_SAFE_INTEGER + 1, '100']) {
      expect(Cents.safeParse(value).success).toBe(false);
    }
  });

  it('R-ORDER-11: OrderCode es EM- más 6 caracteres Crockford base32', () => {
    expect(OrderCode.safeParse('EM-7K2Q9D').success).toBe(true);
    for (const value of ['EM-7K2Q9', 'EM-7K2Q9DD', 'em-7k2q9d', 'EM-7K2QIL', 'EM-7K2QOU']) {
      expect(OrderCode.safeParse(value).success).toBe(false);
    }
  });

  it('R-ORDER-11: TrackingToken son 22 caracteres base64url', () => {
    expect(TrackingToken.safeParse('AbCdEfGhIjKlMnOpQrSt-_').success).toBe(true);
    expect(TrackingToken.safeParse('AbCdEfGhIjKlMnOpQrSt+/').success).toBe(false);
  });

  it('Slug solo admite minúsculas, dígitos y guiones simples', () => {
    expect(Slug.safeParse('vela-ejemplo-luna').success).toBe(true);
    for (const value of ['Vela', 'vela--luna', '-vela', 'vela_luna', '']) {
      expect(Slug.safeParse(value).success).toBe(false);
    }
  });

  it('ProvinceCode tiene las 24 provincias ISO 3166-2:AR', () => {
    expect(ProvinceCode.options).toHaveLength(24);
    expect(ProvinceCode.safeParse('AR-C').success).toBe(true);
    expect(ProvinceCode.safeParse('AR-I').success).toBe(false);
  });
});

describe('catálogo de errores', () => {
  it('cada code está en SCREAMING_SNAKE_CASE y tiene un estado HTTP de error', () => {
    for (const code of errorCodes) {
      expect(code).toMatch(/^[A-Z][A-Z0-9]*(_[A-Z0-9]+)*$/);
      expect(errorHttpStatus(code)).toBeGreaterThanOrEqual(400);
      expect(errorHttpStatus(code)).toBeLessThan(600);
    }
  });

  it('respeta los estados de docs/domain/errores.md en los casos clave', () => {
    expect(errorHttpStatus('VALIDATION_FAILED')).toBe(400);
    expect(errorHttpStatus('STOCK_VERSION_CONFLICT')).toBe(409);
    expect(errorHttpStatus('IDEMPOTENCY_KEY_REUSED')).toBe(422);
    expect(errorHttpStatus('PAYMENT_PROVIDER_UNAVAILABLE')).toBe(503);
    expect(errorHttpStatus('MEDIA_TOO_LARGE')).toBe(413);
  });

  it('tiene 46 codes: los 45 de errores.md más TOTP_ALREADY_ENABLED', () => {
    expect(Object.keys(errorCatalog)).toHaveLength(46);
  });

  it('isErrorCode distingue codes del catálogo', () => {
    expect(isErrorCode('NOT_FOUND')).toBe(true);
    expect(isErrorCode('NOPE')).toBe(false);
  });
});

describe('Problem', () => {
  const base = { type: 'about:blank', title: 'El stock cambió', status: 409 } as const;

  it('R-STOCK-05: STOCK_VERSION_CONFLICT exige el valor y la versión actuales', () => {
    const ok = {
      ...base,
      code: 'STOCK_VERSION_CONFLICT',
      currentOnHand: 7,
      currentReserved: 2,
      currentVersion: 15,
    };
    expect(Problem.parse(ok)).toEqual(ok);
    expect(Problem.safeParse({ ...base, code: 'STOCK_VERSION_CONFLICT' }).success).toBe(false);
  });

  it('un code sin campos extra valida con la base', () => {
    expect(Problem.safeParse({ ...base, status: 404, code: 'NOT_FOUND' }).success).toBe(true);
  });

  it('rechaza codes que no están en el catálogo y un type distinto de about:blank', () => {
    expect(Problem.safeParse({ ...base, code: 'NOPE' }).success).toBe(false);
    expect(Problem.safeParse({ ...base, type: 'https://x', code: 'NOT_FOUND' }).success).toBe(
      false,
    );
  });

  it('hay un esquema por code', () => {
    expect(Object.keys(problemSchemas).sort()).toEqual([...errorCodes].sort());
  });
});

describe('pageOf', () => {
  it('valida items, page, pageSize y total', () => {
    const schema = pageOf(z.string());
    expect(schema.parse({ items: ['a'], page: 1, pageSize: 24, total: 1 }).items).toEqual(['a']);
    expect(schema.safeParse({ items: [], page: 0, pageSize: 24, total: 0 }).success).toBe(false);
  });
});

describe('defineEndpoint', () => {
  const getOne = defineEndpoint({
    method: 'GET',
    path: 'things/:slug',
    summary: 'Una cosa',
    auth: 'public',
    params: z.object({ slug: Slug }),
    response: z.object({ ok: z.boolean() }),
    errors: ['NOT_FOUND'],
  });

  it('arma la ruta completa bajo /api/v1 y lista los parámetros', () => {
    expect(getOne.fullPath).toBe('/api/v1/things/:slug');
    expect(getOne.pathParams).toEqual(['slug']);
    expect(getOne.successStatus).toBe(200);
    expect(getOne.bodyKind).toBe('json');
  });

  it('suma los errores comunes según la forma del endpoint', () => {
    expect(getOne.allErrors).toEqual(['VALIDATION_FAILED', 'INTERNAL_ERROR', 'NOT_FOUND']);
    const adminPost = defineEndpoint({
      method: 'POST',
      path: 'admin/x',
      summary: 'x',
      auth: 'admin',
      response: null,
      responseKind: 'empty',
      errors: [],
    });
    expect(adminPost.allErrors).toEqual([
      'UNAUTHENTICATED',
      'SESSION_EXPIRED',
      'FORBIDDEN',
      'CSRF_INVALID',
      'INTERNAL_ERROR',
    ]);
    expect(adminPost.successStatus).toBe(204);
    expect(commonErrorsFor({ ...adminPost, method: 'GET' })).not.toContain('CSRF_INVALID');
  });

  it('falla si los parámetros de la ruta no coinciden con params', () => {
    expect(() =>
      defineEndpoint({
        method: 'GET',
        path: 'things/:id',
        summary: 'x',
        auth: 'public',
        params: z.object({ slug: Slug }),
        response: z.object({}),
        errors: [],
      }),
    ).toThrow(/no coinciden/);
  });

  it('falla si response no corresponde con responseKind', () => {
    expect(() =>
      defineEndpoint({
        method: 'GET',
        path: 'x',
        summary: 'x',
        auth: 'public',
        response: null,
        errors: [],
      }),
    ).toThrow(/response/);
  });

  it('buildPath reemplaza y codifica los parámetros', () => {
    expect(buildPath(getOne, { slug: 'vela ejemplo' })).toBe('/api/v1/things/vela%20ejemplo');
    expect(() => buildPath(getOne)).toThrow(/:slug/);
  });
});

describe('searchParamsToRecord', () => {
  it('toma el primer valor salvo en las claves múltiples', () => {
    const params = new URLSearchParams('q=a&q=b&intencion=x&intencion=y');
    expect(searchParamsToRecord(params, ['intencion'])).toEqual({ q: 'a', intencion: ['x', 'y'] });
  });
});
