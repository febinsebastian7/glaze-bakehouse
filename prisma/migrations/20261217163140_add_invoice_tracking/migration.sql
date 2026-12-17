/*
  Warnings:

  - A unique constraint covering the columns `[invoiceNumber]` on the table `Order` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateEnum
CREATE TYPE "InvoiceEmailStatus" AS ENUM ('NOT_SENT', 'SENDING', 'SENT', 'FAILED');

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "invoiceEmailError" TEXT,
ADD COLUMN     "invoiceEmailSentAt" TIMESTAMP(3),
ADD COLUMN     "invoiceEmailStatus" "InvoiceEmailStatus" NOT NULL DEFAULT 'NOT_SENT',
ADD COLUMN     "invoiceIssuedAt" TIMESTAMP(3),
ADD COLUMN     "invoiceNumber" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Order_invoiceNumber_key" ON "Order"("invoiceNumber");
