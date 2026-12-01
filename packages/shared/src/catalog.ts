import { z } from 'zod';
import { idr } from './money';
import { optional, required } from './text';

const ids = z.array(z.string().min(1)).max(20);

// An Option type.
export const NameInput = z.object({ name: required(100) });
export type NameInput = z.input<typeof NameInput>;

// A URL segment: lowercase letters and digits, words joined by single hyphens. Left out on input, it is derived from the name.
export const Slug = z
  .string()
  .max(100)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'lowercase letters, digits and single hyphens only');

// A Category is a Line of the Store (Calm, Flow, Pulse).
export const CategoryInput = z.object({ name: required(100), slug: Slug.optional(), description: optional(2000).optional() });
export type CategoryInput = z.input<typeof CategoryInput>;
export const CategoryUpdate = CategoryInput.partial();
export type CategoryUpdate = z.input<typeof CategoryUpdate>;
// Response schemas document the API and drive the contract test; nothing parses a real response with them.
export const Category = z.object({ id: z.string(), name: z.string(), slug: z.string(), description: z.string().nullable() });
export type Category = z.infer<typeof Category>;
// Enough of a Category to label a card or link to its page.
export const CategoryRef = Category.pick({ name: true, slug: true });
export type CategoryRef = z.infer<typeof CategoryRef>;

export const OptionValueInput = z.object({ value: required(50) });
export type OptionValueInput = z.input<typeof OptionValueInput>;
export const OptionValue = z.object({ id: z.string(), value: z.string() });
export type OptionValue = z.infer<typeof OptionValue>;
export const OptionType = z.object({ id: z.string(), name: z.string(), values: z.array(OptionValue) });
export type OptionType = z.infer<typeof OptionType>;

export const ProductInput = z.object({
  name: required(200),
  slug: Slug.optional(),
  // What kind of thing it is, such as Sneakers or Slip-on.
  type: required(100),
  description: z.string().trim().max(5000),
  // Plain-text specifications.
  specs: optional(5000).optional(),
  categoryId: z.string().min(1),
  price: idr,
  // The Option types whose values tell its Variants apart, such as Size and Colour.
  optionTypeIds: ids,
  // Uploaded image URLs, in display order; the first is the main image.
  images: z.array(z.url()).max(10).optional(),
});
export type ProductInput = z.input<typeof ProductInput>;
export const ProductUpdate = ProductInput.extend({ archived: z.boolean() }).partial();
export type ProductUpdate = z.input<typeof ProductUpdate>;

export const VariantInput = z.object({
  sku: required(64),
  stock: z.int().min(0).max(1_000_000),
  // Overrides the Product price; null or left out means the Product price applies.
  price: idr.nullable().optional(),
  // Exactly one per Option type of the Product.
  optionValueIds: ids,
  // An uploaded image URL showing this Variant, such as its colour; null clears it.
  image: z.url().nullable().optional(),
});
export type VariantInput = z.input<typeof VariantInput>;
// Setting Stock needs the Stock the Admin last saw: checkout decrements it concurrently, so a stale form must
// get 409 rather than overwrite a reservation.
export const VariantUpdate = VariantInput.extend({ archived: z.boolean(), expectedStock: z.int().min(0) })
  .partial()
  .refine((v) => v.stock === undefined || v.expectedStock !== undefined, {
    path: ['expectedStock'],
    message: 'required when setting stock',
  });
export type VariantUpdate = z.input<typeof VariantUpdate>;

// What a Variant sells for: its own price if set, otherwise its Product's.
export const effectivePrice = (variant: { price: number | null }, product: { price: number }) =>
  variant.price ?? product.price;

// At or below this Stock, a Variant shows "only N left".
export const LOW_STOCK = 5;
export const LowStockQuery = z.object({ below: z.coerce.number().pipe(z.int().min(1).max(1_000_000)).default(LOW_STOCK) });

// low_stock: at or below LOW_STOCK, or fewer left than the quantity wanted.
export const StockState = z.enum(['in_stock', 'low_stock', 'out_of_stock']);
export type StockState = z.infer<typeof StockState>;
export const stockState = (stock: number, quantity = 0): StockState =>
  stock === 0 ? 'out_of_stock' : stock <= LOW_STOCK || stock < quantity ? 'low_stock' : 'in_stock';

export const AdminVariant = z.object({
  id: z.string(),
  productId: z.string(),
  sku: z.string(),
  stock: z.int(),
  price: z.int().nullable(),
  effectivePrice: z.int(),
  archived: z.boolean(),
  optionValueIds: z.array(z.string()),
  image: z.string().nullable(),
});
export type AdminVariant = z.infer<typeof AdminVariant>;
export const AdminProduct = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  type: z.string(),
  description: z.string(),
  specs: z.string().nullable(),
  categoryId: z.string(),
  price: z.int(),
  archived: z.boolean(),
  optionTypeIds: z.array(z.string()),
  images: z.array(z.string()),
  variants: z.array(AdminVariant),
});
export type AdminProduct = z.infer<typeof AdminProduct>;
export const LowStockVariant = AdminVariant.extend({ productName: z.string() });
export type LowStockVariant = z.infer<typeof LowStockVariant>;

// Storefront. Public, so only Products and Variants on sale (not Archived) ever appear.
const csv = z
  .string()
  .transform((s) => s.split(',').filter(Boolean))
  .pipe(ids);
const amount = z.coerce.number().pipe(idr);
// newest: latest first (default). price_asc and price_desc order by the Product's base price, not a Variant's override.
// relevance only means something with `q`: names starting with it, then names containing it, newest first within each; without `q` it is newest.
export const SORTS = ['newest', 'price_asc', 'price_desc', 'relevance'] as const;
export const StorefrontQuery = z.object({
  categoryId: z.string().min(1).optional(),
  // The Line's slug.
  categorySlug: z.string().min(1).max(100).optional(),
  // The Product type, case-insensitive: "sneakers".
  type: z.string().trim().min(1).max(100).optional(),
  sort: z.enum(SORTS).default('newest'),
  // Name search.
  q: z.string().trim().max(100).optional(),
  minPrice: amount.optional(),
  maxPrice: amount.optional(),
  // Option value ids, comma-separated. Values of one Option type are alternatives (M or L); different types must all match (M and Red).
  optionValueIds: csv.optional(),
  page: z.coerce.number().pipe(z.int().min(1).max(10_000)).default(1),
  pageSize: z.coerce.number().pipe(z.int().min(1).max(50)).default(20),
});
export type StorefrontQuery = z.input<typeof StorefrontQuery>;

export const ProductSummary = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  type: z.string(),
  categoryId: z.string(),
  // The Line, so a card can show "Calm".
  category: CategoryRef,
  // Lowest effective price among its Variants on sale.
  fromPrice: z.int(),
  inStock: z.boolean(),
  // Its main image, if it has any.
  image: z.string().nullable(),
});
export type ProductSummary = z.infer<typeof ProductSummary>;
export const ProductPage = z.object({ items: z.array(ProductSummary), total: z.int(), page: z.int(), pageSize: z.int() });
export type ProductPage = z.infer<typeof ProductPage>;

export const StorefrontVariant = z.object({
  id: z.string(),
  optionValueIds: z.array(z.string()),
  effectivePrice: z.int(),
  stock: z.int(),
  image: z.string().nullable(),
});
export type StorefrontVariant = z.infer<typeof StorefrontVariant>;
export const StorefrontProduct = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  type: z.string(),
  description: z.string(),
  specs: z.string().nullable(),
  category: Category,
  images: z.array(z.string()),
  // Only the Option values some Variant on sale uses, so every pick can resolve to a Variant.
  optionTypes: z.array(OptionType),
  variants: z.array(StorefrontVariant),
});
export type StorefrontProduct = z.infer<typeof StorefrontProduct>;
