import { stockMovementQuery, variantMovementQuery } from '../inventory/query';
import { UpdateStockBody } from '../inventory/schemas';
import { findHealthClaims } from '../therapies/schemas';
import { AttributeAxes, CreateProductBody, UpdateProductBody, VariantAttributes } from './schemas';

describe('esquemas del catálogo', () => {
  const variant = { sku: 'EJ-001', priceCents: 890_000 };
  const product = {
    slug: 'vela-ejemplo-luna',
    name: 'Vela ejemplo · Luna',
    categoryId: '0193a1b2-0000-7000-8000-000000000001',
    description: 'Ejemplo',
    variants: [variant],
  };

  it('R-STOCK-01: el producto nace con al menos una variante', () => {
    expect(CreateProductBody.safeParse({ ...product, variants: [] }).success).toBe(false);
    const parsed = CreateProductBody.parse(product);
    expect(parsed.active).toBe(false);
    expect(parsed.variants[0]).toMatchObject({ attributes: {}, active: true, initialOnHand: 0 });
  });

  it('R-ORDER-05 (análogo): los cuerpos son estrictos y rechazan campos que no existen', () => {
    expect(CreateProductBody.safeParse({ ...product, stock: 3 }).success).toBe(false);
    expect(UpdateProductBody.safeParse({ variants: [] }).success).toBe(false);
  });

  it('R-CAT-01: los ejes no se repiten y no llevan ":"', () => {
    expect(AttributeAxes.safeParse(['Aroma', 'Tamaño']).success).toBe(true);
    expect(AttributeAxes.safeParse(['Aroma', 'Aroma']).success).toBe(false);
    expect(AttributeAxes.safeParse(['Aroma:x']).success).toBe(false);
    expect(VariantAttributes.safeParse({ Aroma: 'Lavanda' }).success).toBe(true);
    expect(VariantAttributes.safeParse({ Aroma: '' }).success).toBe(false);
  });

  it('R-STOCK-09: el admin solo elige ajuste, rotura o devolución', () => {
    expect(UpdateStockBody.parse({ expectedVersion: 3, onHand: 7 }).reason).toBe('adjustment');
    expect(
      UpdateStockBody.safeParse({ expectedVersion: 3, onHand: 7, reason: 'sale' }).success,
    ).toBe(false);
    expect(UpdateStockBody.safeParse({ expectedVersion: 3, onHand: -1 }).success).toBe(false);
  });
});

describe('R-THER-02: palabras de salud en las terapias', () => {
  it('encuentra palabras enteras sin distinguir mayúsculas ni tildes', () => {
    expect(findHealthClaims('Esta práctica CURA y Sána. Es un tratamiento.')).toEqual([
      'cura',
      'sana',
      'tratamiento',
    ]);
    expect(findHealthClaims('Trata de relajarte')).toEqual(['trata']);
  });

  it('no marca palabras que solo contienen esas letras', () => {
    expect(findHealthClaims('Una curadora sanadora con su retrato')).toEqual([]);
    expect(findHealthClaims('')).toEqual([]);
  });
});

describe('stockMovementQuery', () => {
  it('ida y vuelta del historial de stock', () => {
    const raw =
      'variante=0193a1b2-0000-7000-8000-000000000001&motivo=breakage&desde=2026-12-01&hasta=2026-12-07&pagina=2';
    const value = stockMovementQuery.parse(new URLSearchParams(raw));
    expect(value).toMatchObject({ reason: 'breakage', page: 2 });
    expect(stockMovementQuery.serialize(value).toString()).toBe(raw);
    expect(variantMovementQuery.parse(new URLSearchParams())).toEqual({ page: 1 });
  });
});
