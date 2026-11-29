-- Adds the drop countdown, pre-order and cost-snapshot fields.
-- Additive and safe to run more than once. Apply BEFORE deploying the code that uses them:
--   docker exec -i casalogy-postgres sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < prisma/manual/2026-11-29_drop_and_preorder.sql

ALTER TABLE "products"    ADD COLUMN IF NOT EXISTS "dropAt"     TIMESTAMP(3);
ALTER TABLE "products"    ADD COLUMN IF NOT EXISTS "isPreOrder" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "order_items" ADD COLUMN IF NOT EXISTS "isPreOrder" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "order_items" ADD COLUMN IF NOT EXISTS "costPrice"  DECIMAL(10,2);

-- Stock history follows its variant, so removing a size or colour from a product is not blocked.
ALTER TABLE "stock_movements" DROP CONSTRAINT IF EXISTS "stock_movements_variantId_fkey";
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_variantId_fkey"
  FOREIGN KEY ("variantId") REFERENCES "product_variants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
