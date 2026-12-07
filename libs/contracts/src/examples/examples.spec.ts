import { allEndpoints } from '../registry';
import { type JsonEndpointId, type ResponseOf, responseExamples } from './responses';

describe('fixtures (D8)', () => {
  const examples = responseExamples as Record<string, unknown>;

  it('hay un ejemplo por cada endpoint que responde JSON, y ninguno de más', () => {
    const jsonIds = allEndpoints.filter((e) => e.endpoint.responseKind === 'json').map((e) => e.id);
    expect(Object.keys(examples).sort()).toEqual([...jsonIds].sort());
  });

  it.each(
    allEndpoints
      .filter((e) => e.endpoint.response !== null)
      .map((e) => [e.id, e.endpoint] as const),
  )('%s: el ejemplo valida contra su esquema', (id, endpoint) => {
    const result = endpoint.response!.safeParse(examples[id]);
    if (!result.success) throw new Error(`${id}: ${JSON.stringify(result.error.issues, null, 2)}`);
  });

  it('los datos son visiblemente de ejemplo: emails de example.com y URLs de example.invalid', () => {
    const text = JSON.stringify(examples);
    for (const email of text.match(/[\w.+-]+@[\w.-]+/g) ?? [])
      expect(email).toMatch(/@example\.com$|%40example\.com/);
    for (const url of text.match(/https?:\/\/[^"\s]+/g) ?? [])
      expect(url).toMatch(/^https:\/\/example\.invalid\//);
  });
});

describe('tipos de los fixtures', () => {
  it('ResponseOf rechaza un ejemplo con la forma equivocada y JsonEndpointId excluye los 204', () => {
    // @ts-expect-error: code tiene que ser un OrderCode (string), no un número.
    const bad: ResponseOf<'orders.track'> = { ...responseExamples['orders.track'], code: 1 };
    // @ts-expect-error: auth/csrf responde 204, no tiene ejemplo JSON.
    const noJson: JsonEndpointId = 'identity.csrf';
    expect([bad, noJson]).toHaveLength(2);
  });
});
