export function invoicePdfFilename(invoiceNumber: string) {
  // Invoice numbers contain slashes, which are unsafe in a downloaded filename.
  return `Glaze-Bakehouse-${invoiceNumber.replaceAll("/", "-")}.pdf`;
}
