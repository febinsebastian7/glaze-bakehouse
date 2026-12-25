-- Persist the tax classification used at the time an online order is created.
-- Existing lines remain intentionally unclassified rather than being guessed.
ALTER TABLE "OrderItem"
ADD COLUMN "hsnCode" TEXT,
ADD COLUMN "gstRate" INTEGER;

-- Manual invoices are independent of checkout orders and payments. They retain
-- immutable tax, line-item, and generated-PDF snapshots for audit purposes.
CREATE TYPE "InvoiceSupplyType" AS ENUM ('INTRA_STATE', 'INTER_STATE');
CREATE TYPE "ManualInvoiceSource" AS ENUM ('OFFLINE', 'WHATSAPP', 'PHONE');

CREATE TABLE "ManualInvoice" (
    "id" TEXT NOT NULL,
    "invoiceNumber" TEXT NOT NULL,
    "financialYear" TEXT NOT NULL,
    "source" "ManualInvoiceSource" NOT NULL DEFAULT 'OFFLINE',
    "customerName" TEXT NOT NULL,
    "customerPhone" TEXT NOT NULL,
    "customerEmail" TEXT,
    "billingAddress" TEXT,
    "customerGstin" TEXT,
    "supplyType" "InvoiceSupplyType" NOT NULL,
    "subtotal" INTEGER NOT NULL,
    "discount" INTEGER NOT NULL DEFAULT 0,
    "taxableAmount" INTEGER NOT NULL,
    "deliveryCharge" INTEGER NOT NULL DEFAULT 0,
    "deliveryGstRate" INTEGER NOT NULL DEFAULT 0,
    "deliveryCgst" INTEGER NOT NULL DEFAULT 0,
    "deliverySgst" INTEGER NOT NULL DEFAULT 0,
    "deliveryIgst" INTEGER NOT NULL DEFAULT 0,
    "cgst" INTEGER NOT NULL DEFAULT 0,
    "sgst" INTEGER NOT NULL DEFAULT 0,
    "igst" INTEGER NOT NULL DEFAULT 0,
    "totalGst" INTEGER NOT NULL DEFAULT 0,
    "grandTotal" INTEGER NOT NULL,
    "pdf" BYTEA NOT NULL,
    "pdfGeneratedAt" TIMESTAMP(3) NOT NULL,
    "createdByUid" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ManualInvoice_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ManualInvoiceItem" (
    "id" TEXT NOT NULL,
    "manualInvoiceId" TEXT NOT NULL,
    "productId" TEXT,
    "description" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unitPrice" INTEGER NOT NULL,
    "lineSubtotal" INTEGER NOT NULL,
    "discountAmount" INTEGER NOT NULL,
    "taxableAmount" INTEGER NOT NULL,
    "hsnCode" TEXT NOT NULL,
    "gstRate" INTEGER NOT NULL,
    "cgst" INTEGER NOT NULL DEFAULT 0,
    "sgst" INTEGER NOT NULL DEFAULT 0,
    "igst" INTEGER NOT NULL DEFAULT 0,
    "totalGst" INTEGER NOT NULL DEFAULT 0,
    "lineTotal" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ManualInvoiceItem_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ManualInvoice_invoiceNumber_key" ON "ManualInvoice"("invoiceNumber");
CREATE INDEX "ManualInvoice_createdAt_idx" ON "ManualInvoice"("createdAt");
CREATE INDEX "ManualInvoiceItem_manualInvoiceId_idx" ON "ManualInvoiceItem"("manualInvoiceId");

ALTER TABLE "ManualInvoiceItem"
ADD CONSTRAINT "ManualInvoiceItem_manualInvoiceId_fkey"
FOREIGN KEY ("manualInvoiceId") REFERENCES "ManualInvoice"("id") ON DELETE CASCADE ON UPDATE CASCADE;
