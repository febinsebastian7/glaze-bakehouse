"use client";

import { ArrowRight, ShoppingCart } from "lucide-react";
import { usePathname } from "next/navigation";

import { useStore } from "@/components/store/StoreProvider";

const money = (value: number) => `₹${value.toLocaleString("en-IN")}`;

function isShoppingRoute(pathname: string) {
  return (
    pathname === "/" ||
    pathname === "/cakes" ||
    pathname === "/desserts" ||
    pathname === "/flavours" ||
    pathname.startsWith("/product/")
  );
}

export default function FloatingCart() {
  const pathname = usePathname();
  const { cartCount, total, cartOpen, setCartOpen } = useStore();

  // This is deliberately a route-level render guard rather than a visual
  // hiding rule so transactional, account, and admin flows never render it.
  if (!isShoppingRoute(pathname) || !cartCount || cartOpen) return null;

  return (
    <button
      type="button"
      onClick={() => setCartOpen(true)}
      aria-label={`Open bag with ${cartCount} ${cartCount === 1 ? "item" : "items"}, total ${money(total)}`}
      className="glaze-floating-cart fixed bottom-[calc(env(safe-area-inset-bottom)+1rem)] left-1/2 z-30 inline-flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-3 rounded-full border border-white/10 bg-[var(--cocoa)] px-4 py-3 text-[var(--cream-light)] shadow-[0_14px_34px_rgba(74,46,28,.28)] transition duration-200 ease-out hover:-translate-y-1 hover:bg-[#5a3724] focus-visible:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--honey)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--vanilla)] active:translate-y-0 active:scale-[0.97] md:bottom-[calc(env(safe-area-inset-bottom)+1.5rem)]"
    >
      <ShoppingCart size={16} strokeWidth={1.9} aria-hidden="true" />
      <span className="whitespace-nowrap text-[9px] font-semibold uppercase tracking-[0.14em]">
        {cartCount} {cartCount === 1 ? "item" : "items"}
      </span>
      <span aria-hidden="true" className="h-4 w-px bg-white/20" />
      <span className="whitespace-nowrap font-display text-lg leading-none">{money(total)}</span>
      <ArrowRight size={16} strokeWidth={1.9} aria-hidden="true" />
    </button>
  );
}
