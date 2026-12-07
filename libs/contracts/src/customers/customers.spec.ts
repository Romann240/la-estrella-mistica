import { RegisterCustomerBody, ResetPasswordBody } from '../identity/schemas';
import { adminCustomerQuery } from './query';
import { AddressInput, PostalCode, UpdateMeBody } from './schemas';

describe('cuenta del cliente', () => {
  const address = {
    recipientName: 'Ejemplo · Persona',
    street: 'Calle Ejemplo',
    streetNumber: '123',
    city: 'Ciudad Ejemplo',
    provinceCode: 'AR-C',
    postalCode: 'c1425abc',
  };

  it('R-CUST-02: la dirección normaliza el código postal y completa los opcionales', () => {
    expect(AddressInput.parse(address)).toMatchObject({
      postalCode: 'C1425ABC',
      unit: null,
      notes: null,
    });
    expect(PostalCode.safeParse('1425').success).toBe(true);
    expect(PostalCode.safeParse('14').success).toBe(false);
    expect(AddressInput.safeParse({ ...address, provinceCode: 'AR-I' }).success).toBe(false);
  });

  it('R-AUTH-01: la contraseña del registro tiene al menos 8 caracteres', () => {
    const body = {
      fullName: 'Ejemplo',
      email: 'ejemplo@example.com',
      phone: '+54 11 0000-0000',
      password: '1234567',
    };
    expect(RegisterCustomerBody.safeParse(body).success).toBe(false);
    expect(RegisterCustomerBody.safeParse({ ...body, password: '12345678' }).success).toBe(true);
    expect(RegisterCustomerBody.safeParse({ ...body, password: '12345678', address }).success).toBe(
      true,
    );
  });

  it('R-AUTH-02: los códigos son de 6 dígitos', () => {
    const body = { email: 'ejemplo@example.com', password: '12345678' };
    expect(ResetPasswordBody.safeParse({ ...body, code: '123456' }).success).toBe(true);
    expect(ResetPasswordBody.safeParse({ ...body, code: '12345' }).success).toBe(false);
  });

  it('el perfil no deja cambiar el email', () => {
    expect(UpdateMeBody.safeParse({ email: 'otro@example.com' }).success).toBe(false);
  });

  it('adminCustomerQuery: ida y vuelta', () => {
    const value = adminCustomerQuery.parse(new URLSearchParams('q=ana&pagina=3'));
    expect(adminCustomerQuery.serialize(value).toString()).toBe('q=ana&pagina=3');
  });
});
