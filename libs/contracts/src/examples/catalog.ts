/**
 * Fixtures del catálogo. Todo lo que está acá es de ejemplo: nombres "… ejemplo …",
 * precios redondos y URLs de example.invalid. Las categorías, intenciones, productos y
 * precios reales son A VALIDAR.
 */
import type {
  AdminCategory,
  AdminIntention,
  AdminProduct,
  AdminProductListItem,
  AdminVariant,
  CatalogFilters,
  Category,
  Intention,
  ProductCard,
  ProductDetail,
} from '../catalog/schemas';
import type { StockLevel, StockMovement } from '../inventory/schemas';
import type { Image, MediaAsset } from '../media/schemas';
import { exampleAt, exampleId } from './ids';

export function exampleImage(name: string, altText: string): Image {
  return {
    url: `https://example.invalid/media/${name}.jpg`,
    altText,
    width: 1200,
    height: 1200,
    renditions: [
      { width: 400, url: `https://example.invalid/media/${name}-400.webp` },
      { width: 800, url: `https://example.invalid/media/${name}-800.webp` },
    ],
  };
}

export const exampleCategories: Category[] = [
  {
    id: exampleId(101),
    slug: 'velas-ejemplo',
    name: 'Velas (ejemplo)',
    image: exampleImage('categoria-velas', 'Ejemplo · Velas'),
  },
  { id: exampleId(102), slug: 'sahumerios-ejemplo', name: 'Sahumerios (ejemplo)', image: null },
];
const [velas, sahumerios] = exampleCategories as [Category, Category];

export const exampleIntentions: Intention[] = [
  { id: exampleId(111), slug: 'intencion-ejemplo-a', name: 'Intención ejemplo A' },
  { id: exampleId(112), slug: 'intencion-ejemplo-b', name: 'Intención ejemplo B' },
];

const lunaImage = exampleImage('vela-ejemplo-luna', 'Ejemplo · Vela con forma de luna');
const lavandaImage = exampleImage('sahumerio-ejemplo-lavanda', 'Ejemplo · Sahumerio de lavanda');

export const exampleProductCards: ProductCard[] = [
  {
    id: exampleId(201),
    slug: 'vela-ejemplo-luna',
    name: 'Vela ejemplo · Luna',
    category: { slug: velas.slug, name: velas.name },
    image: lunaImage,
    priceFromCents: 1_000_000,
    stockStatus: 'available',
    pickupOnly: false,
    featuredRank: 1,
  },
  {
    id: exampleId(202),
    slug: 'sahumerio-ejemplo',
    name: 'Sahumerio ejemplo',
    category: { slug: sahumerios.slug, name: sahumerios.name },
    image: lavandaImage,
    priceFromCents: 500_000,
    stockStatus: 'low',
    pickupOnly: true,
    featuredRank: null,
  },
];
const [lunaCard, sahumerioCard] = exampleProductCards as [ProductCard, ProductCard];

export const exampleProductDetail: ProductDetail = {
  ...sahumerioCard,
  description: 'Ejemplo · Descripción del producto.',
  usageInstructions: 'Ejemplo · Modo de uso.',
  safetyWarnings: 'Ejemplo · Advertencias de seguridad.',
  intentions: exampleIntentions,
  images: [lavandaImage],
  attributeAxes: ['Aroma'],
  options: [{ axis: 'Aroma', values: ['Lavanda', 'Sándalo'] }],
  variants: [
    {
      id: exampleId(301),
      attributes: { Aroma: 'Lavanda' },
      label: 'Lavanda',
      priceCents: 500_000,
      available: 2,
      stockStatus: 'low',
    },
    {
      id: exampleId(302),
      attributes: { Aroma: 'Sándalo' },
      label: 'Sándalo',
      priceCents: 500_000,
      available: 0,
      stockStatus: 'out',
    },
  ],
};

export const exampleCatalogFilters: CatalogFilters = {
  categories: exampleCategories,
  intentions: exampleIntentions,
  attributes: [{ axis: 'Aroma', values: ['Lavanda', 'Sándalo'] }],
  priceRangeCents: { min: 500_000, max: 1_000_000 },
};

// --- Panel -------------------------------------------------------------------------------

export const exampleStockLevel: StockLevel = {
  variantId: exampleId(301),
  onHand: 5,
  reserved: 3,
  available: 2,
  version: 14,
  stockStatus: 'low',
  updatedAt: exampleAt(10),
};

const lunaVariant: AdminVariant = {
  id: exampleId(303),
  sku: 'EJEMPLO-001',
  attributes: {},
  label: '',
  priceCents: 1_000_000,
  position: 0,
  active: true,
  stock: {
    ...exampleStockLevel,
    variantId: exampleId(303),
    onHand: 8,
    reserved: 0,
    available: 8,
    version: 3,
    stockStatus: 'available',
  },
};

export const exampleAdminProductListItem: AdminProductListItem = {
  id: lunaCard.id,
  slug: lunaCard.slug,
  name: lunaCard.name,
  category: lunaCard.category,
  active: true,
  featuredRank: 1,
  image: lunaImage,
  variants: [lunaVariant],
};

export const exampleAdminProduct: AdminProduct = {
  ...exampleAdminProductListItem,
  categoryId: velas.id,
  description: 'Ejemplo · Descripción del producto.',
  usageInstructions: null,
  safetyWarnings: 'Ejemplo · No dejar la vela encendida sin supervisión.',
  attributeAxes: [],
  intentionIds: [exampleIntentions[0]!.id],
  pickupOnly: false,
  images: [{ assetId: exampleId(401), position: 0, image: lunaImage }],
  createdAt: exampleAt(1),
  updatedAt: exampleAt(5),
};

export const exampleAdminCategories: AdminCategory[] = exampleCategories.map(
  (category, position) => ({
    id: category.id,
    slug: category.slug,
    name: category.name,
    position,
    active: true,
    imageAssetId: category.image ? exampleId(402) : null,
    image: category.image,
    productsCount: 1,
  }),
);

export const exampleAdminIntentions: AdminIntention[] = exampleIntentions.map(
  (intention, position) => ({
    ...intention,
    position,
    active: true,
    productsCount: 1,
  }),
);

export const exampleStockMovements: StockMovement[] = [
  {
    id: exampleId(501),
    variantId: exampleId(301),
    productName: 'Sahumerio ejemplo',
    variantLabel: 'Lavanda',
    sku: 'EJEMPLO-002',
    reason: 'adjustment',
    quantityBefore: 4,
    quantityAfter: 6,
    delta: 2,
    actorType: 'admin',
    actor: { id: exampleId(1), email: 'admin.ejemplo@example.com' },
    orderCode: null,
    note: 'Ejemplo · Conteo del local',
    createdAt: exampleAt(8),
  },
  {
    id: exampleId(502),
    variantId: exampleId(301),
    productName: 'Sahumerio ejemplo',
    variantLabel: 'Lavanda',
    sku: 'EJEMPLO-002',
    reason: 'sale',
    quantityBefore: 6,
    quantityAfter: 5,
    delta: -1,
    actorType: 'system',
    actor: null,
    orderCode: 'EM-7K2Q9D',
    note: null,
    createdAt: exampleAt(9),
  },
];

export const exampleMediaAsset: MediaAsset = {
  id: exampleId(401),
  url: lunaImage.url,
  contentType: 'image/jpeg',
  byteSize: 250_000,
  width: 1200,
  height: 1200,
  renditions: lunaImage.renditions,
  createdAt: exampleAt(1),
};
