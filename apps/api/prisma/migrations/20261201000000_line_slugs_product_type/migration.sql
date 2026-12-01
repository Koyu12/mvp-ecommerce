-- Category (the Line) and Product get a unique slug; Category gets a description; Product gets a type and specs.
ALTER TABLE "category" ADD COLUMN "slug" TEXT, ADD COLUMN "description" TEXT;
ALTER TABLE "product" ADD COLUMN "slug" TEXT, ADD COLUMN "type" TEXT, ADD COLUMN "specs" TEXT;

-- Backfill slugs from names: lowercase, runs of non-alphanumerics become "-", trimmed. A repeat gets "-2", "-3", ... in creation order.
UPDATE "category" c SET "slug" = s."slug"
FROM (
  SELECT id, CASE WHEN rn = 1 THEN base ELSE base || '-' || rn END AS "slug"
  FROM (
    SELECT id, base, row_number() OVER (PARTITION BY base ORDER BY "createdAt", id) AS rn
    FROM (
      SELECT id, "createdAt", COALESCE(NULLIF(trim(BOTH '-' FROM regexp_replace(lower(name), '[^a-z0-9]+', '-', 'g')), ''), 'line') AS base
      FROM "category"
    ) b
  ) r
) s
WHERE c.id = s.id;

UPDATE "product" p SET "slug" = s."slug"
FROM (
  SELECT id, CASE WHEN rn = 1 THEN base ELSE base || '-' || rn END AS "slug"
  FROM (
    SELECT id, base, row_number() OVER (PARTITION BY base ORDER BY "createdAt", id) AS rn
    FROM (
      SELECT id, "createdAt", COALESCE(NULLIF(trim(BOTH '-' FROM regexp_replace(lower(name), '[^a-z0-9]+', '-', 'g')), ''), 'product') AS base
      FROM "product"
    ) b
  ) r
) s
WHERE p.id = s.id;

-- Existing Products had no type: use the name of their Category (for example "T-shirts") until the Admin sets a real one.
UPDATE "product" p SET "type" = c."name" FROM "category" c WHERE c.id = p."categoryId";

ALTER TABLE "category" ALTER COLUMN "slug" SET NOT NULL;
ALTER TABLE "product" ALTER COLUMN "slug" SET NOT NULL, ALTER COLUMN "type" SET NOT NULL;
CREATE UNIQUE INDEX "category_slug_key" ON "category"("slug");
CREATE UNIQUE INDEX "product_slug_key" ON "product"("slug");
