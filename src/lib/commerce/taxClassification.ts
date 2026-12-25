export type TaxClassification = {
  label: string;
  hsnCode: string;
  gstRate: number;
};

export type TaxClassifiableProduct = {
  name: string;
  description?: string | null;
  category?: "CAKE" | "DESSERT" | "cake" | "dessert";
};

export const cakeAndPastryTaxClassification: TaxClassification = {
  label: "Cakes & Pastries",
  hsnCode: "19059010",
  gstRate: 5,
};

export const sweetBiscuitTaxClassification: TaxClassification = {
  label: "Sweet Biscuits & Cookies",
  hsnCode: "19053100",
  gstRate: 5,
};

export const knownTaxClassifications = [
  cakeAndPastryTaxClassification,
  sweetBiscuitTaxClassification,
] as const;

/**
 * Only classifications established for the catalogue are inferred. Chocolate-
 * coated biscuits/cookies deliberately return null because they may be taxed
 * differently and must be classified by the owner before invoicing.
 */
export function inferProductTaxClassification(product: TaxClassifiableProduct): TaxClassification | null {
  const category = product.category?.toUpperCase();
  const text = `${product.name} ${product.description ?? ""}`.toLowerCase();
  const isBiscuitOrCookie = /\b(biscuit|cookie)s?\b/.test(text);
  const isChocolateCoated = isBiscuitOrCookie && /\b(chocolate|cocoa|coated)\b/.test(text);

  if (isBiscuitOrCookie) {
    return isChocolateCoated ? null : sweetBiscuitTaxClassification;
  }

  if (category === "CAKE" || /\b(cake|pastr(?:y|ies))\b/.test(text)) {
    return cakeAndPastryTaxClassification;
  }

  return null;
}
