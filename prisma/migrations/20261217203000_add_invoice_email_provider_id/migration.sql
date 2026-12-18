-- Store the Resend message identifier only after its API accepts an invoice.
-- This provides an audit trail without storing any email-provider credentials.
ALTER TABLE "Order" ADD COLUMN "invoiceEmailProviderId" TEXT;
