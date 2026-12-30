-- Allow previously used manual invoice SI numbers to be reused after manual sequence adjustment.
-- Existing ManualInvoice records and the prior migration remain untouched.
DROP INDEX IF EXISTS "ManualInvoice_serialNumber_key";
