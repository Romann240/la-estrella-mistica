/**
 * Datos de ejemplo del seed (D5 del 03B). Todo dice "Ejemplo": las categorías, intenciones,
 * productos, precios y textos reales son A VALIDAR. Sin imágenes.
 */

export interface SeedCategory {
  slug: string;
  name: string;
  position: number;
}

export interface SeedVariant {
  sku: string;
  attributes: Record<string, string>;
  priceCents: number;
  position: number;
  onHand: number;
}

export interface SeedProduct {
  slug: string;
  name: string;
  categorySlug: string;
  description: string;
  usageInstructions: string | null;
  safetyWarnings: string | null;
  attributeAxes: string[];
  intentionSlugs: string[];
  pickupOnly: boolean;
  featuredRank: number | null;
  variants: SeedVariant[];
}

export const seedCategories: SeedCategory[] = [
  { slug: 'ejemplo-velas', name: 'Ejemplo · Velas', position: 0 },
  { slug: 'ejemplo-sahumerios', name: 'Ejemplo · Sahumerios', position: 1 },
  { slug: 'ejemplo-esencias', name: 'Ejemplo · Esencias', position: 2 },
  { slug: 'ejemplo-cristales', name: 'Ejemplo · Cristales', position: 3 },
];

export const seedIntentions: SeedCategory[] = ['A', 'B', 'C', 'D'].map((letter, position) => ({
  slug: `ejemplo-intencion-${letter.toLowerCase()}`,
  name: `Ejemplo · Intención ${letter}`,
  position,
}));

/** Cómo varía cada categoría: velas por color, sahumerios por aroma, esencias por aroma y tamaño. */
const variantsByCategory: Record<string, { axes: string[]; combos: Record<string, string>[] }> = {
  'ejemplo-velas': {
    axes: ['Color'],
    combos: [{ Color: 'Violeta' }, { Color: 'Blanco' }],
  },
  'ejemplo-sahumerios': {
    axes: ['Aroma'],
    combos: [{ Aroma: 'Lavanda' }, { Aroma: 'Sándalo' }, { Aroma: 'Mirra' }],
  },
  'ejemplo-esencias': {
    axes: ['Aroma', 'Tamaño'],
    combos: [
      { Aroma: 'Lavanda', Tamaño: '10 ml' },
      { Aroma: 'Lavanda', Tamaño: '30 ml' },
      { Aroma: 'Rosa', Tamaño: '10 ml' },
      { Aroma: 'Rosa', Tamaño: '30 ml' },
    ],
  },
  'ejemplo-cristales': { axes: [], combos: [{}] },
};

/** Stock variado: sin stock, poco y bastante (D5). */
const STOCK_CYCLE = [0, 2, 15];
const PRODUCTS_PER_CATEGORY = 6;

function buildProducts(): SeedProduct[] {
  const products: SeedProduct[] = [];
  let stockIndex = 0;
  seedCategories.forEach((category, categoryIndex) => {
    const shape = variantsByCategory[category.slug]!;
    const label = category.name.replace('Ejemplo · ', '').replace(/s$/, '').replace(/le$/, 'l');
    for (let i = 0; i < PRODUCTS_PER_CATEGORY; i++) {
      const number = String(i + 1).padStart(2, '0');
      const basePrice = ((i % 4) + 1) * 500_000; // $5.000 a $20.000, redondos
      products.push({
        slug: `${category.slug}-${number}`,
        name: `Ejemplo · ${label} ${number}`,
        categorySlug: category.slug,
        description: `Ejemplo · Descripción del producto ${number} de ${category.name.replace('Ejemplo · ', '').toLowerCase()}.`,
        usageInstructions: i % 2 === 0 ? 'Ejemplo · Modo de uso.' : null,
        safetyWarnings:
          category.slug === 'ejemplo-velas' ? 'Ejemplo · Advertencias de seguridad.' : null,
        attributeAxes: shape.axes,
        intentionSlugs: [seedIntentions[i % 4]!.slug, seedIntentions[(i + 1) % 4]!.slug],
        pickupOnly: i === PRODUCTS_PER_CATEGORY - 1,
        // Los 4 destacados: el primero de cada categoría (el de rank 1 es el spotlight).
        featuredRank: i === 0 ? categoryIndex + 1 : null,
        variants: shape.combos.map((attributes, position) => ({
          sku: `EJ-${category.slug.replace('ejemplo-', '').slice(0, 3).toUpperCase()}-${number}-${position + 1}`,
          attributes,
          priceCents: attributes['Tamaño'] === '30 ml' ? basePrice * 2 : basePrice,
          position,
          onHand: STOCK_CYCLE[stockIndex++ % STOCK_CYCLE.length]!,
        })),
      });
    }
  });
  return products;
}

export const seedProducts: SeedProduct[] = buildProducts();

/** Métodos de entrega. Nombres, textos y si están activos: A VALIDAR. Sin tarifas (quedan para el panel). */
export const seedShippingMethods = [
  { kind: 'pickup', name: 'Ejemplo · Retiro en el local', position: 0, active: true },
  { kind: 'local_delivery', name: 'Ejemplo · Envío local', position: 1, active: false },
  {
    kind: 'national_shipping',
    name: 'Ejemplo · Correo a todo el país',
    position: 2,
    active: false,
  },
] as const;

/** Valores por defecto de la configuración (R-SET-01). Los A VALIDAR van en null. */
export const seedSettings: Record<string, unknown> = {
  'store.name': 'La Estrella Mística',
  'store.whatsapp': null,
  'store.legal': null,
  'inventory.reservation_minutes': 30,
  'inventory.low_stock_threshold': 3,
};
