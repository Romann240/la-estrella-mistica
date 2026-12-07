import { z } from 'zod';
import { StockStatus } from '../common/enums';
import { Cents, Id, IsoDateTime, LongText, ShortText, Slug } from '../common/primitives';
import { StockLevel } from '../inventory/schemas';
import { Image } from '../media/schemas';

// --- Atributos libres (R-CAT-01, R-CAT-02) ---------------------------------------------

/** Eje de atributo declarado en el producto ("Aroma", "Tamaño"). Sin ":", que separa eje y valor en la URL. */
export const AttributeAxis = z
  .string()
  .trim()
  .min(1)
  .max(40)
  .regex(/^[^:]+$/);

export const AttributeValue = z.string().trim().min(1).max(80);

/** Valores de una variante para cada eje: `{ "Aroma": "Lavanda" }`. Sin ejes, `{}`. */
export const VariantAttributes = z.record(AttributeAxis, AttributeValue);
export type VariantAttributes = z.infer<typeof VariantAttributes>;

/** Ejes del producto, sin repetidos y en orden. */
export const AttributeAxes = z
  .array(AttributeAxis)
  .max(5)
  .refine((axes) => new Set(axes).size === axes.length, 'Hay ejes repetidos');

/** Valores posibles de un eje, para los selectores de la ficha y los filtros. */
export const AttributeOption = z.object({
  axis: AttributeAxis,
  values: z.array(AttributeValue).min(1),
});
export type AttributeOption = z.infer<typeof AttributeOption>;

/** SKU de la variante. El formato real es A VALIDAR; acá solo se acota. */
export const Sku = z.string().trim().min(1).max(64);

// --- Tienda ----------------------------------------------------------------------------

export const CategoryRef = z.object({ slug: Slug, name: z.string() });
export type CategoryRef = z.infer<typeof CategoryRef>;

/** Categoría (también es la card de "colección" del inicio). Las categorías reales: A VALIDAR. */
export const Category = z.object({
  id: Id,
  slug: Slug,
  name: z.string(),
  image: Image.nullable(),
});
export type Category = z.infer<typeof Category>;

/** Intención o propósito del producto. Las intenciones reales: A VALIDAR. */
export const Intention = z.object({ id: Id, slug: Slug, name: z.string() });
export type Intention = z.infer<typeof Intention>;

/** Card del catálogo, de destacados y de favoritos. */
export const ProductCard = z.object({
  id: Id,
  slug: Slug,
  name: z.string(),
  category: CategoryRef,
  image: Image.nullable(),
  /** El precio más bajo entre las variantes activas. */
  priceFromCents: Cents,
  /** El mejor estado de stock entre las variantes activas. */
  stockStatus: StockStatus,
  pickupOnly: z.boolean(),
  /** Null = no destacado (R-CAT-06). */
  featuredRank: z.int().min(1).nullable(),
});
export type ProductCard = z.infer<typeof ProductCard>;

/** Variante en la ficha. Solo las activas; el SKU no se publica. */
export const PublicVariant = z.object({
  id: Id,
  attributes: VariantAttributes,
  /** "Lavanda · 50 g"; vacío si el producto no tiene ejes. */
  label: z.string(),
  priceCents: Cents,
  /** Lo que se ve como "Quedan N" (R-STOCK-04). */
  available: z.int().min(0),
  stockStatus: StockStatus,
});
export type PublicVariant = z.infer<typeof PublicVariant>;

/** Ficha del producto (`GET catalog/products/:slug`). */
export const ProductDetail = ProductCard.extend({
  description: z.string(),
  usageInstructions: z.string().nullable(),
  safetyWarnings: z.string().nullable(),
  intentions: z.array(Intention),
  images: z.array(Image),
  attributeAxes: z.array(AttributeAxis),
  /** Valores por eje, derivados de las variantes activas, para dibujar los selectores. */
  options: z.array(AttributeOption),
  variants: z.array(PublicVariant).min(1),
});
export type ProductDetail = z.infer<typeof ProductDetail>;

/** Lo que se puede filtrar en el catálogo (`GET catalog/filters`). */
export const CatalogFilters = z.object({
  categories: z.array(Category),
  intentions: z.array(Intention),
  attributes: z.array(AttributeOption),
  /** Null si no hay productos activos. */
  priceRangeCents: z.object({ min: Cents, max: Cents }).nullable(),
});
export type CatalogFilters = z.infer<typeof CatalogFilters>;

// --- Panel -----------------------------------------------------------------------------

export const AdminVariant = z.object({
  id: Id,
  sku: Sku,
  attributes: VariantAttributes,
  label: z.string(),
  priceCents: Cents,
  position: z.int().min(0),
  active: z.boolean(),
  stock: StockLevel,
});
export type AdminVariant = z.infer<typeof AdminVariant>;

export const AdminProductImage = z.object({
  assetId: Id,
  position: z.int().min(0),
  image: Image,
});
export type AdminProductImage = z.infer<typeof AdminProductImage>;

/** Fila del buscador del panel: el producto con sus variantes y su stock. */
export const AdminProductListItem = z.object({
  id: Id,
  slug: Slug,
  name: z.string(),
  category: CategoryRef,
  active: z.boolean(),
  featuredRank: z.int().min(1).nullable(),
  image: Image.nullable(),
  variants: z.array(AdminVariant),
});
export type AdminProductListItem = z.infer<typeof AdminProductListItem>;

export const AdminProduct = AdminProductListItem.extend({
  categoryId: Id,
  description: z.string(),
  usageInstructions: z.string().nullable(),
  safetyWarnings: z.string().nullable(),
  attributeAxes: z.array(AttributeAxis),
  intentionIds: z.array(Id),
  pickupOnly: z.boolean(),
  images: z.array(AdminProductImage),
  createdAt: IsoDateTime,
  updatedAt: IsoDateTime,
});
export type AdminProduct = z.infer<typeof AdminProduct>;

/** Alta de variante. El stock inicial se registra como un movimiento `adjustment` (R-STOCK-08). */
export const VariantInput = z.strictObject({
  sku: Sku,
  attributes: VariantAttributes.default({}),
  priceCents: Cents,
  position: z.int().min(0).optional(),
  active: z.boolean().default(true),
  initialOnHand: z.int().min(0).max(1_000_000).default(0),
});
export type VariantInput = z.input<typeof VariantInput>;

const productFields = {
  slug: Slug,
  name: ShortText,
  categoryId: Id,
  description: LongText,
  usageInstructions: LongText.nullable(),
  safetyWarnings: LongText.nullable(),
  attributeAxes: AttributeAxes,
  intentionIds: z.array(Id).max(20),
  pickupOnly: z.boolean(),
  featuredRank: z.int().min(1).nullable(),
  active: z.boolean(),
};

/** `POST admin/products`: el producto nace con al menos una variante (R-STOCK-01). */
export const CreateProductBody = z.strictObject({
  ...productFields,
  usageInstructions: productFields.usageInstructions.default(null),
  safetyWarnings: productFields.safetyWarnings.default(null),
  attributeAxes: productFields.attributeAxes.default([]),
  intentionIds: productFields.intentionIds.default([]),
  pickupOnly: productFields.pickupOnly.default(false),
  featuredRank: productFields.featuredRank.default(null),
  active: productFields.active.default(false),
  variants: z.array(VariantInput).min(1).max(100),
});
export type CreateProductBody = z.input<typeof CreateProductBody>;

/** `PATCH admin/products/:id`: cambia el producto; las variantes tienen sus propios endpoints. */
export const UpdateProductBody = z.strictObject(productFields).partial();
export type UpdateProductBody = z.infer<typeof UpdateProductBody>;

export const UpdateVariantBody = z
  .strictObject({
    sku: Sku,
    attributes: VariantAttributes,
    priceCents: Cents,
    position: z.int().min(0),
    active: z.boolean(),
  })
  .partial();
export type UpdateVariantBody = z.infer<typeof UpdateVariantBody>;

/** `PUT admin/products/:id/images`: la lista completa, en orden. La primera es la principal. */
export const SetProductImagesBody = z.strictObject({
  images: z.array(z.strictObject({ assetId: Id, altText: z.string().trim().max(200) })).max(20),
});
export type SetProductImagesBody = z.infer<typeof SetProductImagesBody>;

export const AdminCategory = z.object({
  id: Id,
  slug: Slug,
  name: z.string(),
  position: z.int().min(0),
  active: z.boolean(),
  imageAssetId: Id.nullable(),
  image: Image.nullable(),
  productsCount: z.int().min(0),
});
export type AdminCategory = z.infer<typeof AdminCategory>;

const categoryFields = {
  slug: Slug,
  name: ShortText,
  position: z.int().min(0),
  active: z.boolean(),
  imageAssetId: Id.nullable(),
};
export const CreateCategoryBody = z.strictObject({
  ...categoryFields,
  position: categoryFields.position.default(0),
  active: categoryFields.active.default(true),
  imageAssetId: categoryFields.imageAssetId.default(null),
});
export type CreateCategoryBody = z.input<typeof CreateCategoryBody>;
export const UpdateCategoryBody = z.strictObject(categoryFields).partial();
export type UpdateCategoryBody = z.infer<typeof UpdateCategoryBody>;

export const AdminIntention = z.object({
  id: Id,
  slug: Slug,
  name: z.string(),
  position: z.int().min(0),
  active: z.boolean(),
  productsCount: z.int().min(0),
});
export type AdminIntention = z.infer<typeof AdminIntention>;

const intentionFields = {
  slug: Slug,
  name: ShortText,
  position: z.int().min(0),
  active: z.boolean(),
};
export const CreateIntentionBody = z.strictObject({
  ...intentionFields,
  position: intentionFields.position.default(0),
  active: intentionFields.active.default(true),
});
export type CreateIntentionBody = z.input<typeof CreateIntentionBody>;
export const UpdateIntentionBody = z.strictObject(intentionFields).partial();
export type UpdateIntentionBody = z.infer<typeof UpdateIntentionBody>;
