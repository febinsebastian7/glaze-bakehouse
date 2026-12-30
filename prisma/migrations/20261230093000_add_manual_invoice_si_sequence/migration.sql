-- Dedicated persistent SI number sequence for manual invoices only.
-- Online checkout Order invoices continue using InvoiceSequence untouched.
CREATE TABLE "ManualInvoiceSequence" (
    "id" TEXT NOT NULL DEFAULT 'primary',
    "lastNumber" INTEGER NOT NULL DEFAULT 280,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ManualInvoiceSequence_pkey" PRIMARY KEY ("id")
);

-- Seed the initial sequence so the first new manual invoice receives SI number 281.
INSERT INTO "ManualInvoiceSequence" ("id", "lastNumber", "updatedAt")
VALUES ('primary', 280, CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO NOTHING;

-- Nullable so existing manual invoices retain their original data untouched.
ALTER TABLE "ManualInvoice"
ADD COLUMN "serialNumber" INTEGER;

CREATE UNIQUE INDEX "ManualInvoice_serialNumber_key" ON "ManualInvoice"("serialNumber");
