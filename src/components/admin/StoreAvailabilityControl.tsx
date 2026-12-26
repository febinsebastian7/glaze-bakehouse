"use client";

import { LoaderCircle, Power } from "lucide-react";
import { useState } from "react";

import { useStore } from "@/components/store/StoreProvider";

export default function StoreAvailabilityControl() {
  const { storeOpen, storeAvailabilityLoading, setStoreOpen } = useStore();
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const updateAvailability = async () => {
    if (saving || storeAvailabilityLoading) return;
    const next = !storeOpen;
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/store-availability", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ isOpen: next }) });
      const result = await response.json().catch(() => ({})) as { isOpen?: boolean; message?: string };
      if (!response.ok || typeof result.isOpen !== "boolean") throw new Error(result.message ?? "Store availability could not be updated.");
      setStoreOpen(result.isOpen);
      setMessage(result.isOpen ? "The storefront is accepting orders." : "The storefront is closed to new orders and cake bookings.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Store availability could not be updated.");
    } finally {
      setSaving(false);
    }
  };

  return <section className={`rounded-[1.55rem] border p-4 sm:p-5 ${storeOpen ? "border-[#cddfc7] bg-[#f2f8ef]" : "border-[#e7c7ba] bg-[#fff1ec]"}`}>
    <div className="flex flex-wrap items-center justify-between gap-4"><div><p className="glaze-eyebrow text-[var(--caramel)]">Store availability</p><h2 className="mt-1 font-display text-3xl">{storeOpen ? "Open for orders" : "Currently Not Accepting Orders"}</h2><p className="mt-2 max-w-xl text-sm leading-6 text-[var(--cocoa)]/65">This applies immediately to checkout and custom cake requests. Existing orders are not changed.</p></div><button type="button" onClick={() => void updateAvailability()} disabled={saving || storeAvailabilityLoading} className={`inline-flex min-h-12 items-center gap-2 rounded-full px-5 text-[9px] font-semibold uppercase tracking-[.13em] disabled:opacity-55 ${storeOpen ? "bg-[var(--cocoa)] text-white" : "bg-[#496a42] text-white"}`}>{saving || storeAvailabilityLoading ? <><LoaderCircle size={15} className="animate-spin" /> Saving</> : <><Power size={15} /> {storeOpen ? "Close bakery" : "Open bakery"}</>}</button></div>
    {message && <p role="status" className="mt-3 text-sm leading-6 text-[var(--cocoa)]/70">{message}</p>}
  </section>;
}
