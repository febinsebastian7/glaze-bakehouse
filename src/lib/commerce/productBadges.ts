import type { ProductBadge, ProductBadgePosition, ProductBadgeShape } from "@/types/product";

export const productBadgeShapes: ProductBadgeShape[] = ["ribbon", "rounded", "pill", "circle"];
export const productBadgePositions: ProductBadgePosition[] = ["top-left", "top-right", "bottom-left", "bottom-right"];

const hexColor = /^#[0-9a-fA-F]{6}$/;

function text(value: unknown, label: string) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > 48) throw new Error(`${label} text must be between 1 and 48 characters.`);
  return value.trim();
}

function color(value: unknown, label: string) {
  if (typeof value !== "string" || !hexColor.test(value)) throw new Error(`${label} colour must be a six-digit hexadecimal value.`);
  return value;
}

/** Validates an optional product badge received from the trusted admin form. */
export function productBadge(value: unknown, label: string): ProductBadge | undefined {
  if (value === undefined || value === null) return undefined;
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(`${label} settings are invalid.`);
  const input = value as Record<string, unknown>;
  if (typeof input.shape !== "string" || !productBadgeShapes.includes(input.shape as ProductBadgeShape)) throw new Error(`${label} shape is invalid.`);
  if (typeof input.position !== "string" || !productBadgePositions.includes(input.position as ProductBadgePosition)) throw new Error(`${label} position is invalid.`);
  const discountPercentage = input.discountPercentage === undefined || input.discountPercentage === null || input.discountPercentage === ""
    ? undefined
    : typeof input.discountPercentage === "number" && Number.isInteger(input.discountPercentage) && input.discountPercentage > 0 && input.discountPercentage <= 100
      ? input.discountPercentage
      : (() => { throw new Error(`${label} discount percentage must be between 1 and 100.`); })();
  return {
    text: text(input.text, label),
    backgroundColor: color(input.backgroundColor, label),
    textColor: color(input.textColor, label),
    shape: input.shape as ProductBadgeShape,
    position: input.position as ProductBadgePosition,
    ...(discountPercentage ? { discountPercentage } : {}),
  };
}

/** Database content is treated defensively so a malformed legacy JSON value never breaks the storefront. */
export function storedProductBadge(value: unknown): ProductBadge | undefined {
  try {
    return productBadge(value, "Product badge");
  } catch {
    return undefined;
  }
}
