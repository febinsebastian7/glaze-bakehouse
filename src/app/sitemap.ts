
import type { MetadataRoute } from "next";

import { listPublicProducts } from "@/lib/repositories/products";
import { absoluteUrl } from "@/lib/seo/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes = [
    "/",
    "/cakes",
    "/desserts",
    "/custom-cake",
    "/about",
    "/founder",
    "/faq",
    "/contact",
    "/flavours",
    "/reviews",
    "/delivery",
  ];

  const staticEntries: MetadataRoute.Sitemap = staticRoutes.map((route) => ({
    url: absoluteUrl(route),
    changeFrequency: "weekly",
    priority: route === "/" ? 1 : 0.7,
  }));

  const products = await listPublicProducts();

  const productEntries: MetadataRoute.Sitemap = products.map((product) => ({
    url: absoluteUrl(`/product/${encodeURIComponent(product.slug)}`),
    lastModified: new Date(product.updatedAt),
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  return [...staticEntries, ...productEntries];
}
