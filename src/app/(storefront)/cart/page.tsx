"use client";

import Link from "next/link";
import { ArrowRight, ShoppingBag, Trash2 } from "lucide-react";

import Footer from "@/components/footer/Footer";
import Navbar from "@/components/navbar/Navbar";
import ProductImage from "@/components/products/ProductImage";
import QuantityControl from "@/components/products/QuantityControl";
import { useStore } from "@/components/store/StoreProvider";

const money = (value: number) => `₹${value.toLocaleString("en-IN")}`;

export default function CartPage() {
  const {
    cartItems,
    setCartQuantity,
    removeFromCart,
    subtotal,
    cgst,
    sgst,
    totalGst,
    deliveryCharge,
    total,
    storeOpen,
  } = useStore();

  return (
    <>
      <Navbar />
      <main className="container-glaze py-12 md:py-20">
        <p className="glaze-eyebrow text-[var(--caramel)]">Your order</p>
        <h1 className="mt-3 font-display text-5xl tracking-[-.04em] md:text-7xl">Your bag.</h1>
        {cartItems.length === 0 ? (
          <div className="mt-10 rounded-[2rem] bg-[var(--cream-light)] px-6 py-20 text-center">
            <ShoppingBag size={34} className="mx-auto text-[var(--caramel)]" />
            <h2 className="mt-5 font-display text-3xl">Nothing in your bag yet.</h2>
            <p className="mt-2 text-sm text-[var(--cocoa)]/60">
              A cake and a dessert can belong to one beautiful order.
            </p>
            <Link
              href="/cakes"
              className="glaze-primary-button mt-7 inline-flex rounded-full px-5 py-3 text-[9px] font-semibold uppercase tracking-[.15em]"
            >
              Start browsing
            </Link>
          </div>
        ) : (
          <div className="mt-9 grid gap-8 lg:grid-cols-[1fr_370px]">
            <section className="rounded-[1.75rem] border border-[var(--cocoa)]/10 bg-[var(--cream-light)] px-5 md:px-7">
              {cartItems.map(({ product, quantity, specialInstructions }) => (
                <article
                  key={product.id}
                  className="flex gap-4 border-b border-[var(--cocoa)]/10 py-5 last:border-0"
                >
                  <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-2xl bg-[#e6d6c2]">
                    <ProductImage product={product} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex justify-between gap-3">
                      <div>
                        <h2 className="font-display text-2xl leading-none">{product.name}</h2>
                        <p className="mt-1 text-[9px] text-[var(--cocoa)]/55">
                          {product.flavour ?? "Handcrafted"}
                        </p>
                      </div>
                      <button
                        onClick={() => removeFromCart(product.id)}
                        className="text-[var(--cocoa)]/45 hover:text-[var(--caramel)]"
                        aria-label={`Remove ${product.name}`}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                    {specialInstructions && (
                      <p className="mt-2 text-xs italic text-[var(--cocoa)]/65">
                        “{specialInstructions}”
                      </p>
                    )}
                    <div className="mt-3 flex items-center justify-between">
                      <QuantityControl
                        quantity={quantity}
                        onChange={(value) => setCartQuantity(product.id, value)}
                      />
                      <span className="text-sm font-semibold">{money(product.price * quantity)}</span>
                    </div>
                  </div>
                </article>
              ))}
            </section>

            <aside className="h-fit rounded-[1.75rem] bg-[var(--cocoa)] p-6 text-[var(--cream-light)]">
              <p className="glaze-eyebrow text-[var(--honey)]">Order summary</p>

              <div className="mt-6 space-y-3 text-sm text-white/70">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>{money(subtotal)}</span>
                </div>

                <div className="flex justify-between">
                  <span>CGST (2.5%)</span>
                  <span>{money(cgst)}</span>
                </div>

                <div className="flex justify-between">
                  <span>SGST (2.5%)</span>
                  <span>{money(sgst)}</span>
                </div>

                <div className="flex justify-between">
                  <span>Total GST (5%)</span>
                  <span>{money(totalGst)}</span>
                </div>

                <div className="flex justify-between">
                  <span>Delivery</span>
                  <span>{money(deliveryCharge)}</span>
                </div>
              </div>

              <div className="mt-5 flex justify-between border-t border-white/15 pt-5 font-display text-3xl">
                <span>Total</span>
                <span>{money(total)}</span>
              </div>

              {storeOpen ? <Link
                href="/checkout"
                className="mt-6 flex h-12 items-center justify-center gap-2 rounded-full bg-[var(--caramel)] text-[9px] font-semibold uppercase tracking-[.15em] text-white hover:bg-[#ad672d]"
              >
                Checkout <ArrowRight size={14} />
              </Link> : <p role="status" className="mt-6 rounded-xl bg-[#fff1ec] px-4 py-3 text-center text-sm leading-6 text-[#8b4935]">Currently Not Accepting Orders</p>}

              <Link
                href="/desserts"
                className="mt-4 block text-center text-[8px] font-semibold uppercase tracking-[.14em] text-white/55 hover:text-white"
              >
                Continue shopping
              </Link>
            </aside>
          </div>
        )}
      </main>
      <Footer />
    </>
  );
}
