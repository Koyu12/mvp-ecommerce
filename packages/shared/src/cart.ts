import { z } from 'zod';
import { CategoryRef, StockState } from './catalog';

// Cart. It holds Variants and quantities only; prices and Stock are read live on every Cart read.
export const MAX_CART_QUANTITY = 99;
const cartQuantity = z.int().min(1).max(MAX_CART_QUANTITY);
export const CartItemInput = z.object({ variantId: z.string().min(1), quantity: cartQuantity });
export type CartItemInput = z.input<typeof CartItemInput>;
export const CartQuantity = z.object({ quantity: cartQuantity });
export type CartQuantity = z.input<typeof CartQuantity>;
// archived: the Variant or its Product is no longer sold.
// Response schemas document the API and drive the contract test; nothing parses a real response with them.
export const CartAvailability = z.enum([...StockState.options, 'archived']);
export type CartAvailability = z.infer<typeof CartAvailability>;
export const CartLine = z.object({
  variantId: z.string(),
  productId: z.string(),
  productSlug: z.string(),
  productName: z.string(),
  // The Line, so the Cart can show "Calm · EU 43".
  category: CategoryRef,
  // The Variant's image, else the Product's main image; null if neither has one.
  image: z.string().nullable(),
  sku: z.string(),
  options: z.array(z.string()),
  quantity: z.int(),
  // Live effective price, and the one the Customer saw when they last added the item.
  unitPrice: z.int(),
  addedPrice: z.int(),
  priceChanged: z.boolean(),
  lineTotal: z.int(),
  stock: z.int(),
  availability: CartAvailability,
});
export type CartLine = z.infer<typeof CartLine>;
// subtotal counts only lines that can be bought now (not archived, not out of stock). shippingFee is the
// live Store setting, or 0 when no line can be bought; total = subtotal + shippingFee. Checkout snapshots both.
export const Cart = z.object({ items: z.array(CartLine), subtotal: z.int(), shippingFee: z.int(), total: z.int() });
export type Cart = z.infer<typeof Cart>;
