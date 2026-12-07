import {
  AdminSetting,
  isSettingKey,
  parseSettingValue,
  PublicSettings,
  publicSettingKeys,
  settingKeys,
} from './schemas';

describe('settings (D7, R-SET-01 a R-SET-03)', () => {
  it('R-SET-02: cada clave tiene su esquema y una desconocida no es clave', () => {
    expect(settingKeys).toEqual([
      'store.name',
      'store.whatsapp',
      'store.legal',
      'inventory.reservation_minutes',
      'inventory.low_stock_threshold',
    ]);
    expect(isSettingKey('store.name')).toBe(true);
    expect(isSettingKey('store.color')).toBe(false);
  });

  it('R-SET-03: los valores A VALIDAR aceptan null y los demás no', () => {
    expect(parseSettingValue('store.whatsapp', null)).toBeNull();
    expect(parseSettingValue('store.legal', null)).toBeNull();
    expect(parseSettingValue('inventory.low_stock_threshold', null)).toBeNull();
    expect(() => parseSettingValue('store.name', null)).toThrow();
    expect(() => parseSettingValue('inventory.reservation_minutes', null)).toThrow();
  });

  it('valida el formato de cada clave', () => {
    expect(parseSettingValue('store.whatsapp', '+5491100000000')).toBe('+5491100000000');
    expect(() => parseSettingValue('store.whatsapp', '11 0000-0000')).toThrow();
    expect(parseSettingValue('inventory.reservation_minutes', 30)).toBe(30);
    expect(() => parseSettingValue('inventory.reservation_minutes', 0)).toThrow();
    const legal = {
      businessName: 'Ejemplo · Razón social',
      taxId: '20-00000000-0',
      address: 'Ejemplo · Calle 123',
      email: 'ejemplo@example.com',
    };
    expect(parseSettingValue('store.legal', legal)).toEqual(legal);
    expect(() => parseSettingValue('store.legal', { ...legal, taxId: '20000000000' })).toThrow();
  });

  it('el subconjunto público no incluye la duración de la reserva', () => {
    expect(publicSettingKeys).not.toContain('inventory.reservation_minutes');
    const value = PublicSettings.parse({
      storeName: 'La Estrella Mística',
      whatsapp: null,
      legal: null,
      lowStockThreshold: null,
      shippingMethods: [{ kind: 'pickup', name: 'Ejemplo · Retiro', description: null }],
    });
    expect(value.shippingMethods).toHaveLength(1);
  });

  it('AdminSetting valida el valor según la clave', () => {
    expect(
      AdminSetting.safeParse({ key: 'store.name', value: 'x', public: true, updatedAt: null })
        .success,
    ).toBe(true);
    expect(
      AdminSetting.safeParse({ key: 'store.name', value: 3, public: true, updatedAt: null })
        .success,
    ).toBe(false);
  });
});
