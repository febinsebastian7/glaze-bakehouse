
import type { Metadata } from "next";
import { rootMetadata } from "@/lib/seo/metadata";
import {
  Cormorant_Garamond,
  DM_Sans,
  Allura,
} from "next/font/google";
import "./globals.css";
import CartDrawer from "@/components/cart/CartDrawer";
import FloatingCart from "@/components/cart/FloatingCart";
import { StoreProvider } from "@/components/store/StoreProvider";

const display = Cormorant_Garamond({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const sans = DM_Sans({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const script = Allura({
  variable: "--font-script",
  subsets: ["latin"],
  weight: "400",
});

export const metadata: Metadata = rootMetadata();

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning data-scroll-behavior="smooth">
      <body
        className={`${display.variable} ${sans.variable} ${script.variable}`}
      >
        <StoreProvider>
          {children}
          <CartDrawer />
          <FloatingCart />
        </StoreProvider>
      </body>
    </html>
  );
}
