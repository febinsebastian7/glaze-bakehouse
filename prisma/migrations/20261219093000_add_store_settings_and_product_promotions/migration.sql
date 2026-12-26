-- Store availability is a singleton record. Existing storefront behaviour stays open
-- after the migration until the bakery owner changes it in Glaze Admin.
CREATE TABLE "StoreSettings" (
    "id" TEXT NOT NULL DEFAULT 'primary',
    "isOpen" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StoreSettings_pkey" PRIMARY KEY ("id")
);

INSERT INTO "StoreSettings" ("id", "isOpen")
VALUES ('primary', true)
ON CONFLICT ("id") DO NOTHING;

ALTER TABLE "Product"
  ADD COLUMN "seasonalPromotion" JSONB,
  ADD COLUMN "discountBadge" JSONB;
