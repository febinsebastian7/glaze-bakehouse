import type { ProductWriteInput } from "@/lib/repositories/products";
import { productBadge } from "@/lib/commerce/productBadges";
import { isManagedCloudinaryPublicId } from "@/lib/services/cloudinary";
import type { Availability, ProductCategory } from "@/types/product";

const availability = new Set<Availability>(["AVAILABLE", "SOLD_OUT", "HIDDEN"]);
const categories = new Set<ProductCategory>(["cake", "dessert"]);

function requiredString(value: unknown, label: string) {
  if (typeof value !== "string" || !value.trim()) throw new Error(`${label} is required.`);
  return value.trim();
}

function optionalString(value: unknown) {
  return typeof value === "string" ? value.trim() || undefined : undefined;
}

function isCloudinaryImageUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === "res.cloudinary.com" && url.port === "" && url.search === "" && url.hash === "" && /^\/[A-Za-z0-9_-]+\/image\/upload\//.test(url.pathname);
  } catch {
    return false;
  }
}

function productImage(value: unknown) {
  const image = optionalString(value);
  if (!image) return undefined;
  if (image.startsWith("/") && !image.startsWith("//") && !image.includes("\\")) return image;
  if (isCloudinaryImageUrl(image)) return image;
  throw new Error("Product images must use a public image path or a secure Cloudinary delivery URL.");
}

function wholeNumber(value: unknown, label: string, min = 0) {
  if (typeof value !== "number" || !Number.isInteger(value) || value < min) throw new Error(`${label} must be a whole number.`);
  return value;
}

export function validateProductInput(value: unknown): ProductWriteInput {
  if (!value || typeof value !== "object") throw new Error("A product payload is required.");
  const input = value as Record<string, unknown>;
  const category = input.category;
  const productAvailability = input.availability;
  if (typeof category !== "string" || !categories.has(category as ProductCategory)) throw new Error("A valid product category is required.");
  if (typeof productAvailability !== "string" || !availability.has(productAvailability as Availability)) throw new Error("A valid availability value is required.");
  const image = productImage(input.image);
  const imagePublicId = optionalString(input.imagePublicId);
  if (imagePublicId && (!image || !isCloudinaryImageUrl(image) || !isManagedCloudinaryPublicId(imagePublicId))) {
    throw new Error("A Cloudinary image ID must belong to a managed Glaze Bakehouse upload.");
  }

  return {
    slug: requiredString(input.slug, "Slug").toLowerCase(),
    name: requiredString(input.name, "Name"),
    description: requiredString(input.description, "Description"),
    price: wholeNumber(input.price, "Price"),
    category: category as ProductCategory,
    flavour: optionalString(input.flavour),
    size: optionalString(input.size),
    preparationTime: optionalString(input.preparationTime),
    image,
    imagePublicId,
    seasonalPromotion: productBadge(input.seasonalPromotion, "Seasonal promotion"),
    discountBadge: productBadge(input.discountBadge, "Discount badge"),
    availability: productAvailability as Availability,
    featured: input.featured === true,
    freshToday: input.freshToday === true,
    displayOrder: wholeNumber(input.displayOrder, "Display order"),
  };
}
