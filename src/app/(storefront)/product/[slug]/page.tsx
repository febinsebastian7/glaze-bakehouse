import type { Metadata } from "next";
import { notFound } from "next/navigation";

import ProductDetailsClient from "./ProductDetailsClient";
import { getPublicProductBySlug } from "@/lib/repositories/products";
import { pageMetadata } from "@/lib/seo/metadata";

type ProductPageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await getPublicProductBySlug(slug);

  if (!product) {
    return {
      title: "Product not found",
      robots: {
        index: false,
        follow: false,
      },
    };
  }

  const description =
    product.description.length > 155
      ? `${product.description.slice(0, 152).trimEnd()}...`
      : product.description;

  return pageMetadata({
    title: product.name,
    description,
    path: `/product/${encodeURIComponent(product.slug)}`,
    keywords: [
      product.name,
      product.category === "cake" ? "cake" : "dessert",
      "Glaze Bakehouse",
    ],
  });
}

export default async function ProductPage({
  params,
}: ProductPageProps) {
  const { slug } = await params;
  const product = await getPublicProductBySlug(slug);

  if (!product) {
    notFound();
  }

  return <ProductDetailsClient product={product} />;
}