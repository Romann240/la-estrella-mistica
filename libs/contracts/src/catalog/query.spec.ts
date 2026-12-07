import { adminOrderQuery, customerOrderQuery } from '../orders/query';
import { adminProductQuery, type CatalogQuery, catalogQuery } from './query';

const empty: CatalogQuery = {
  q: undefined,
  category: undefined,
  intentions: [],
  attributes: [],
  minPriceCents: undefined,
  maxPriceCents: undefined,
  inStockOnly: false,
  sort: 'featured',
  page: 1,
};

describe('catalogQuery (D6, R-CAT-09)', () => {
  const full: CatalogQuery = {
    q: 'lavanda',
    category: 'velas-de-ejemplo',
    intentions: ['limpieza', 'proteccion'],
    attributes: [
      { axis: 'Aroma', value: 'Lavanda' },
      { axis: 'Tamaño', value: '50 g: grande' },
    ],
    minPriceCents: 300_000,
    maxPriceCents: 1_200_000,
    inStockOnly: true,
    sort: 'price_asc',
    page: 3,
  };

  it('R-CAT-09: ida y vuelta objeto → URL → objeto', () => {
    const url = catalogQuery.serialize(full);
    expect(catalogQuery.parse(new URLSearchParams(url.toString()))).toEqual(full);
  });

  it('R-CAT-09: ida y vuelta URL → objeto → URL', () => {
    const raw =
      'q=lavanda&categoria=velas-de-ejemplo&intencion=limpieza&intencion=proteccion&atributo=Aroma%3ALavanda&precioMin=3000&precioMax=12000&stock=disponible&orden=precio-asc&pagina=3';
    expect(catalogQuery.serialize(catalogQuery.parse(new URLSearchParams(raw))).toString()).toBe(
      raw,
    );
  });

  it('usa los nombres en español y en orden fijo', () => {
    expect(catalogQuery.serialize(full).toString()).toBe(
      'q=lavanda&categoria=velas-de-ejemplo&intencion=limpieza&intencion=proteccion' +
        '&atributo=Aroma%3ALavanda&atributo=Tama%C3%B1o%3A50+g%3A+grande' +
        '&precioMin=3000&precioMax=12000&stock=disponible&orden=precio-asc&pagina=3',
    );
  });

  it('una URL vacía da los valores por defecto, y los valores por defecto no se escriben', () => {
    expect(catalogQuery.parse(new URLSearchParams())).toEqual(empty);
    expect(catalogQuery.serialize(empty).toString()).toBe('');
    expect(catalogQuery.serialize({}).toString()).toBe('');
  });

  it('el precio va en pesos enteros en la URL y en centavos en el objeto', () => {
    expect(catalogQuery.parse(new URLSearchParams('precioMin=5000')).minPriceCents).toBe(500_000);
    expect(() => catalogQuery.serialize({ minPriceCents: 150 })).toThrow(/pesos enteros/);
    expect(catalogQuery.safeParse(new URLSearchParams('precioMin=12.5')).success).toBe(false);
  });

  it('el atributo se corta en el primer ":"', () => {
    expect(
      catalogQuery.parse(new URLSearchParams('atributo=Color:Violeta:oscuro')).attributes,
    ).toEqual([{ axis: 'Color', value: 'Violeta:oscuro' }]);
    expect(catalogQuery.safeParse(new URLSearchParams('atributo=SinValor')).success).toBe(false);
  });

  it('acepta el objeto de query de un framework (repetidos como array o como string suelto)', () => {
    expect(catalogQuery.parse({ intencion: 'limpieza', q: ['a', 'b'] })).toMatchObject({
      intentions: ['limpieza'],
      q: 'a',
    });
  });

  it('estricto: un valor inválido falla; tolerante: ese campo vuelve al valor por defecto', () => {
    const bad = new URLSearchParams('orden=al-azar&pagina=0&q=velas&stock=si');
    expect(catalogQuery.safeParse(bad).success).toBe(false);
    expect(() => catalogQuery.parse(bad)).toThrow();
    expect(catalogQuery.parseLenient(bad)).toEqual({ ...empty, q: 'velas' });
  });

  it('ignora parámetros desconocidos', () => {
    expect(catalogQuery.parse(new URLSearchParams('utm_source=x'))).toEqual(empty);
  });

  it('el esquema del registro valida la query ya decodificada', () => {
    expect(catalogQuery.schema.parse({ orden: 'nombre' }).sort).toBe('name');
    expect(catalogQuery.multi).toEqual(['intencion', 'atributo']);
  });
});

describe('adminProductQuery', () => {
  it('R-CAT-09: ida y vuelta con estado de stock, activo y orden', () => {
    const value = adminProductQuery.parse(
      new URLSearchParams('q=EM-001&stock=bajo&estado=inactivo&orden=stock-asc&pagina=2'),
    );
    expect(value).toMatchObject({
      q: 'EM-001',
      stockStatus: 'low',
      active: 'inactive',
      sort: 'stock_asc',
      page: 2,
    });
    expect(adminProductQuery.serialize(value).toString()).toBe(
      'q=EM-001&stock=bajo&estado=inactivo&orden=stock-asc&pagina=2',
    );
    expect(adminProductQuery.parse(new URLSearchParams()).sort).toBe('name');
  });
});

describe('adminOrderQuery y customerOrderQuery', () => {
  it('ida y vuelta con los identificadores de los enums', () => {
    const raw =
      'q=ana&estado=cancelled&pago=approved&metodo=pickup&reembolso=pendiente&desde=2026-12-01&hasta=2026-12-31&pagina=4';
    const value = adminOrderQuery.parse(new URLSearchParams(raw));
    expect(value).toEqual({
      q: 'ana',
      status: 'cancelled',
      paymentStatus: 'approved',
      shippingMethodKind: 'pickup',
      refundPending: true,
      from: '2026-12-01',
      to: '2026-12-31',
      page: 4,
    });
    expect(adminOrderQuery.serialize(value).toString()).toBe(raw);
    expect(adminOrderQuery.safeParse(new URLSearchParams('desde=01/12/2026')).success).toBe(false);
  });

  it('mis pedidos solo pagina', () => {
    expect(customerOrderQuery.parse(new URLSearchParams('pagina=2'))).toEqual({ page: 2 });
    expect(customerOrderQuery.serialize({ page: 1 }).toString()).toBe('');
  });
});
