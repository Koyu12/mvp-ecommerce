-- Address and Order gain a district and a courier note; Order gains the chosen payment method and paid time;
-- Order items gain the product image shown at checkout.
CREATE TYPE "PaymentMethod" AS ENUM ('qris', 'ewallet', 'va', 'card');

ALTER TABLE "address" ADD COLUMN "district" TEXT, ADD COLUMN "note" TEXT;
ALTER TABLE "order"
  ADD COLUMN "district" TEXT,
  ADD COLUMN "note" TEXT,
  ADD COLUMN "paymentMethod" "PaymentMethod",
  ADD COLUMN "paidAt" TIMESTAMP(3);
ALTER TABLE "order_item" ADD COLUMN "image" TEXT;

-- Existing Orders keep a null district, note and payment method. Paid Orders get no paid time: it was never recorded.
-- Existing items get the image they would have had: the Variant's, else the Product's main one.
UPDATE "order_item" oi SET "image" = COALESCE(v."image", p."images"[1])
FROM "variant" v JOIN "product" p ON p."id" = v."productId"
WHERE v."id" = oi."variantId";
