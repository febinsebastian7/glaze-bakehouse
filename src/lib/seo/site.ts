export const siteName = "Glaze Bakehouse";

export const siteDescription =
  "Glaze Bakehouse is a premium cake bakery crafting celebration cakes, custom cakes, birthday cakes and freshly baked desserts.";

export const CANONICAL_ORIGIN = "https://www.glazebakehouse.com";

export function getSiteUrl() {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();

  if (configured) {
    try {
      const url = new URL(configured);
      if (
        url.protocol === "https:" &&
        url.origin === CANONICAL_ORIGIN
      ) {
        return CANONICAL_ORIGIN;
      }
    } catch {
      // Fall back to the verified production domain.
    }
  }

  return CANONICAL_ORIGIN;
}

export function absoluteUrl(pathname = "/") {
  const origin = getSiteUrl();

  if (!pathname || pathname === "/") return origin;

  return `${origin}${pathname.startsWith("/") ? pathname : `/${pathname}`}`;
}

export const brand = {
  name: siteName,
  shortName: "Glaze",
  location: "Mysuru, Karnataka",
  locationAliases: ["Mysore", "Mysuru"],
  description: siteDescription,
  logoPath: "/brand/glaze-logo.svg",
  markPath: "/brand/glaze-mark-round.svg",
  ogImagePath: "/brand/og-image.png",
} as const;