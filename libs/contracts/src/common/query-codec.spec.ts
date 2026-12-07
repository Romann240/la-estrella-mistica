import {
  dateParam,
  defineQueryCodec,
  enumParam,
  idParam,
  mappedEnumParam,
  pageParam,
  slugParam,
  textParam,
} from './query-codec';

describe('defineQueryCodec', () => {
  it('rechaza dos campos con el mismo parámetro', () => {
    expect(() => defineQueryCodec({ a: textParam('q'), b: slugParam('q') })).toThrow(/repetido/);
  });

  it('campos sueltos: id, fecha, enum y enum mapeado sin default', () => {
    const codec = defineQueryCodec({
      variantId: idParam('variante'),
      from: dateParam('desde'),
      kind: enumParam('tipo', ['a', 'b'] as const),
      mood: mappedEnumParam('animo', { happy: 'feliz' }),
      page: pageParam(),
    });
    const raw =
      'variante=0193a1b2-0000-7000-8000-000000000001&desde=2026-12-01&tipo=b&animo=feliz&pagina=9';
    const value = codec.parse(new URLSearchParams(raw));
    expect(value).toEqual({
      variantId: '0193a1b2-0000-7000-8000-000000000001',
      from: '2026-12-01',
      kind: 'b',
      mood: 'happy',
      page: 9,
    });
    expect(codec.serialize(value).toString()).toBe(raw);
    expect(codec.parseLenient({ variante: 'x', tipo: 'z', animo: 'triste', pagina: '0' })).toEqual({
      variantId: undefined,
      from: undefined,
      kind: undefined,
      mood: undefined,
      page: 1,
    });
  });

  it('el texto se recorta y no admite vacío', () => {
    const codec = defineQueryCodec({ q: textParam('q', 5) });
    expect(codec.parse({ q: '  luna ' })).toEqual({ q: 'luna' });
    expect(codec.safeParse({ q: '   ' }).success).toBe(false);
    expect(codec.safeParse({ q: 'demasiado' }).success).toBe(false);
  });
});
