"use client";

import { Download, FileText, LoaderCircle, Plus, Share2, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import AdminShell from "@/components/admin/AdminShell";
import { invoicePdfFilename } from "@/lib/commerce/invoiceFilename";
import { calculateManualInvoiceTotals, type ManualInvoiceTaxItem } from "@/lib/commerce/manualInvoice";
import { knownTaxClassifications } from "@/lib/commerce/taxClassification";

type CatalogueProduct = {
  id: string;
  name: string;
  description: string;
  price: number;
  category: "cake" | "dessert";
  hsnCode: string | null;
  gstRate: number | null;
};

type InvoiceItemDraft = {
  id: string;
  productId: string;
  description: string;
  quantity: number;
  unitPrice: number;
  hsnCode: string;
  gstRate: "" | number;
};

type GeneratedInvoice = {
  id: string;
  invoiceNumber: string;
  serialNumber?: number | null;
  customerPhone: string;
  pdfUrl?: string;
  pdfBlob?: Blob;
};

type SequenceState = {
  lastIssuedSerialNumber: number;
  nextSerialNumber: number;
};

const gstRates = [0, 5, 12, 18, 28];

function newItem(): InvoiceItemDraft {
  return {
    id: crypto.randomUUID(),
    productId: "",
    description: "",
    quantity: 1,
    unitPrice: 0,
    hsnCode: "",
    gstRate: "",
  };
}

function initialItem(): InvoiceItemDraft {
  return {
    id: "first-invoice-item",
    productId: "",
    description: "",
    quantity: 1,
    unitPrice: 0,
    hsnCode: "",
    gstRate: "",
  };
}

function money(amount: number) {
  return `₹${amount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function toWholeRupees(value: string) {
  const number = Number(value);
  return Number.isInteger(number) && number >= 0 ? number : 0;
}

function displayHsn(hsnCode: string) {
  return hsnCode.replace(/^(\d{4})(\d{2})(\d{2})$/, "$1 $2 $3");
}


function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

export default function ManualInvoiceGenerator() {
  const [catalogue, setCatalogue] = useState<CatalogueProduct[]>([]);
  const [catalogueError, setCatalogueError] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [billingAddress, setBillingAddress] = useState("");
  const [customerGstin, setCustomerGstin] = useState("");
  const [source, setSource] = useState("OFFLINE");
  const [supplyType, setSupplyType] = useState<"INTRA_STATE" | "INTER_STATE">("INTRA_STATE");
  const [items, setItems] = useState<InvoiceItemDraft[]>([initialItem()]);
  const [discount, setDiscount] = useState(0);
  const [deliveryCharge, setDeliveryCharge] = useState(0);
  const [deliveryGstRate, setDeliveryGstRate] = useState<"" | number>("");
  const [formError, setFormError] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [generated, setGenerated] = useState<GeneratedInvoice | null>(null);
  const [pendingPdf, setPendingPdf] = useState<Pick<GeneratedInvoice, "id" | "invoiceNumber" | "serialNumber" | "customerPhone"> | null>(null);
  const [shareMessage, setShareMessage] = useState("");
  const [sequence, setSequence] = useState<SequenceState | null>(null);
  const [sequenceLoading, setSequenceLoading] = useState(true);
  const [sequenceError, setSequenceError] = useState("");
  const [sequenceSuccess, setSequenceSuccess] = useState("");
  const [nextSerialInput, setNextSerialInput] = useState("");
  const [isSavingSequence, setIsSavingSequence] = useState(false);

  useEffect(() => {
    let active = true;

    void fetch("/api/admin/invoices/catalogue", { cache: "no-store" })
      .then(async (response) => {
        const payload = await response.json().catch(() => ({})) as CatalogueProduct[] & { message?: string };
        if (!response.ok || !Array.isArray(payload)) throw new Error(payload.message ?? "The catalogue could not be loaded.");
        if (active) setCatalogue(payload);
      })
      .catch((error: unknown) => {
        if (active) setCatalogueError(errorMessage(error));
      });

    void fetch("/api/admin/invoices/sequence", { cache: "no-store" })
      .then(async (response) => {
        const payload = await response.json().catch(() => ({})) as Partial<SequenceState> & { message?: string };
        if (!response.ok || typeof payload.lastIssuedSerialNumber !== "number" || typeof payload.nextSerialNumber !== "number") {
          throw new Error(payload.message ?? "The invoice serial number sequence could not be loaded.");
        }
        if (active) {
          setSequence({
            lastIssuedSerialNumber: payload.lastIssuedSerialNumber,
            nextSerialNumber: payload.nextSerialNumber,
          });
          setNextSerialInput(String(payload.nextSerialNumber));
        }
      })
      .catch((error: unknown) => {
        if (active) setSequenceError(errorMessage(error));
      })
      .finally(() => {
        if (active) setSequenceLoading(false);
      });

    return () => { active = false; };
  }, []);

  useEffect(() => () => {
    if (generated?.pdfUrl) URL.revokeObjectURL(generated.pdfUrl);
  }, [generated?.pdfUrl]);

  const calculation = useMemo(() => {
    try {
      const invoiceItems: ManualInvoiceTaxItem[] = items.map((item) => {
        if (!item.description.trim()) throw new Error("Add an item description.");
        if (!item.hsnCode.trim()) throw new Error("Choose an HSN classification for every item.");
        if (item.gstRate === "") throw new Error("Choose a GST rate for every item.");
        return {
          productId: item.productId || undefined,
          description: item.description.trim(),
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          hsnCode: item.hsnCode.trim(),
          gstRate: item.gstRate,
        };
      });
      const inferredDeliveryRate = deliveryGstRate === ""
        ? new Set(invoiceItems.map((item) => item.gstRate)).size === 1
          ? invoiceItems[0]?.gstRate ?? 0
          : 0
        : deliveryGstRate;
      return {
        totals: calculateManualInvoiceTotals({
          items: invoiceItems,
          discount,
          deliveryCharge,
          deliveryGstRate: deliveryCharge ? inferredDeliveryRate : 0,
          supplyType,
        }),
        error: "",
      };
    } catch (error) {
      return { totals: null, error: errorMessage(error) };
    }
  }, [deliveryCharge, deliveryGstRate, discount, items, supplyType]);

  function updateItem(id: string, update: Partial<InvoiceItemDraft>) {
    setItems((current) => current.map((item) => item.id === id ? { ...item, ...update } : item));
  }

  function chooseProduct(id: string, productId: string) {
    const product = catalogue.find((candidate) => candidate.id === productId);
    if (!product) {
      updateItem(id, { productId: "" });
      return;
    }
    updateItem(id, {
      productId: product.id,
      description: product.name,
      unitPrice: product.price,
      hsnCode: product.hsnCode ?? "",
      gstRate: product.gstRate ?? "",
    });
  }

  async function loadPdf(invoice: Pick<GeneratedInvoice, "id" | "invoiceNumber" | "serialNumber" | "customerPhone">) {
    const response = await fetch(`/api/admin/invoices/${encodeURIComponent(invoice.id)}/pdf`, { cache: "no-store" });
    if (!response.ok) {
      const result = await response.json().catch(() => ({})) as { message?: string };
      throw new Error(result.message ?? "The saved invoice PDF could not be loaded.");
    }

    const pdfBlob = await response.blob();
    if (pdfBlob.type && pdfBlob.type !== "application/pdf") {
      throw new Error("The saved invoice is not a PDF.");
    }

    return { ...invoice, pdfBlob, pdfUrl: URL.createObjectURL(pdfBlob) } satisfies GeneratedInvoice;
  }

  async function generateInvoice(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    setShareMessage("");

    if (!calculation.totals) {
      setFormError(calculation.error || "Complete the tax classification for every item before generating an invoice.");
      return;
    }

    setIsGenerating(true);
    try {
      const response = await fetch("/api/admin/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName,
          customerPhone,
          customerEmail,
          billingAddress,
          customerGstin,
          source,
          supplyType,
          items,
          discount,
          deliveryCharge,
          deliveryGstRate: deliveryCharge ? (deliveryGstRate === "" ? calculation.totals.deliveryGstRate : deliveryGstRate) : 0,
        }),
      });
      const invoice = await response.json().catch(() => ({})) as { id?: string; invoiceNumber?: string; serialNumber?: number | null; customerPhone?: string; message?: string };
      if (!response.ok || !invoice.id || !invoice.invoiceNumber || !invoice.customerPhone) {
        throw new Error(invoice.message ?? "The invoice could not be generated.");
      }

      if (typeof invoice.serialNumber === "number") {
        setSequence({
          lastIssuedSerialNumber: invoice.serialNumber,
          nextSerialNumber: invoice.serialNumber + 1,
        });
        setNextSerialInput(String(invoice.serialNumber + 1));
      }

      const persistedInvoice = {
        id: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        serialNumber: invoice.serialNumber ?? null,
        customerPhone: invoice.customerPhone,
      };
      try {
        const generatedInvoice = await loadPdf(persistedInvoice);
        setGenerated(generatedInvoice);
        downloadInvoicePdf(generatedInvoice);
        setPendingPdf(null);
      } catch (error) {
        setPendingPdf(persistedInvoice);
        setFormError(`Invoice ${invoice.invoiceNumber} was saved, but its PDF could not be loaded for download: ${errorMessage(error)}`);
      }
    } catch (error) {
      setFormError(errorMessage(error));
    } finally {
      setIsGenerating(false);
    }
  }

  async function saveNextSerialNumber() {
    setSequenceError("");
    setSequenceSuccess("");

    const trimmed = nextSerialInput.trim();
    if (!/^\d+$/.test(trimmed)) {
      setSequenceError("Enter a positive whole number for Next SI Number (no decimals or negative values).");
      return;
    }

    const parsed = Number(trimmed);
    if (!Number.isSafeInteger(parsed) || parsed < 1) {
      setSequenceError("Next SI Number must be a positive whole number greater than zero.");
      return;
    }

    setIsSavingSequence(true);
    try {
      const response = await fetch("/api/admin/invoices/sequence", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nextSerialNumber: parsed }),
      });
      const payload = await response.json().catch(() => ({})) as Partial<SequenceState> & { message?: string };
      if (!response.ok || typeof payload.lastIssuedSerialNumber !== "number" || typeof payload.nextSerialNumber !== "number") {
        throw new Error(payload.message ?? "The next SI number could not be updated.");
      }

      setSequence({
        lastIssuedSerialNumber: payload.lastIssuedSerialNumber,
        nextSerialNumber: payload.nextSerialNumber,
      });
      setNextSerialInput(String(payload.nextSerialNumber));
      setSequenceSuccess(`Updated. Last issued SI number is now ${payload.lastIssuedSerialNumber}, and the next invoice will receive ${payload.nextSerialNumber}.`);
    } catch (error) {
      setSequenceError(errorMessage(error));
    } finally {
      setIsSavingSequence(false);
    }
  }

  function downloadInvoicePdf(invoice: GeneratedInvoice) {
    if (!invoice.pdfUrl) return;
    const link = document.createElement("a");
    link.href = invoice.pdfUrl;
    link.download = invoicePdfFilename(invoice.invoiceNumber);
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  function downloadPdf() {
    if (generated) downloadInvoicePdf(generated);
  }

  async function sharePdf() {
    if (!generated?.pdfBlob) return;
    setShareMessage("");
    const file = new File([generated.pdfBlob], invoicePdfFilename(generated.invoiceNumber), { type: "application/pdf" });
    const shareData = {
      title: `Glaze Bakehouse invoice ${generated.invoiceNumber}`,
      text: `Glaze Bakehouse tax invoice ${generated.invoiceNumber}`,
      files: [file],
    };

    if (!navigator.share || (navigator.canShare && !navigator.canShare(shareData))) {
      const whatsappPhone = generated.customerPhone.replace(/\D/g, "");
      const message = encodeURIComponent(`Glaze Bakehouse tax invoice ${generated.invoiceNumber} is ready. Please attach the PDF that was downloaded to this device.`);
      window.open(`https://wa.me/${whatsappPhone}?text=${message}`, "_blank", "noopener,noreferrer");
      setShareMessage("WhatsApp opened with a prepared message. Attach the saved PDF from your downloads before sending it.");
      return;
    }

    try {
      await navigator.share(shareData);
      setShareMessage("The share sheet opened. Choose WhatsApp and confirm the recipient yourself.");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        setShareMessage("Sharing was cancelled. The saved PDF remains available below.");
      } else {
        setShareMessage("This device could not share the PDF. Download it, then use WhatsApp manually.");
      }
    }
  }

  if (generated?.pdfUrl) return <AdminShell><div className="mx-auto max-w-2xl space-y-4">
    <section className="rounded-[1.8rem] bg-[var(--cocoa)] px-5 py-6 text-center text-[var(--cream-light)] sm:px-7 sm:py-8"><p className="glaze-eyebrow text-[var(--honey)]">Tax invoice {generated.invoiceNumber}{generated.serialNumber != null ? ` • SI No. ${generated.serialNumber}` : ""}</p><h1 className="mt-2 font-display text-4xl leading-none sm:text-5xl">PDF Generated Successfully!</h1><p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-white/65">The exact saved invoice is ready to share or download. No new invoice number will be created.</p></section>
    <section className="rounded-[1.6rem] bg-[var(--cream-white)] p-4 sm:p-5"><div className="grid gap-3 sm:grid-cols-2"><button type="button" onClick={() => void sharePdf()} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#25D366] px-4 text-[10px] font-semibold uppercase tracking-[.12em] text-[#103d22]"><Share2 size={16} /> Share on WhatsApp</button><button type="button" onClick={downloadPdf} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-[var(--cocoa)]/15 px-4 text-[10px] font-semibold uppercase tracking-[.12em]"><Download size={16} /> Download PDF</button></div><p className="mt-3 text-center text-xs leading-5 text-[var(--cocoa)]/60">The PDF download starts automatically. On supported devices, sharing attaches this exact PDF through the system share sheet; otherwise WhatsApp opens with a prepared message so you can attach the downloaded file.</p>{shareMessage && <p role="status" className="mt-3 rounded-xl bg-[#f4ebdf] p-3 text-sm leading-6 text-[var(--cocoa)]/70">{shareMessage}</p>}</section>
  </div></AdminShell>;

  if (pendingPdf) return <AdminShell><div className="mx-auto max-w-xl rounded-[1.8rem] bg-[var(--cream-white)] p-5 text-center sm:p-7"><FileText size={28} className="mx-auto text-[var(--caramel)]" /><p className="glaze-eyebrow mt-4 text-[var(--caramel)]">Invoice saved</p><h1 className="mt-2 font-display text-4xl">Preparing your PDF</h1><p className="mt-3 text-sm leading-6 text-[var(--cocoa)]/65">{formError || "The saved PDF could not be loaded yet. Retry safely without creating another invoice."}</p><button type="button" onClick={() => { setFormError(""); void loadPdf(pendingPdf).then((invoice) => { setGenerated(invoice); downloadInvoicePdf(invoice); setPendingPdf(null); }).catch((error) => setFormError(errorMessage(error))); }} className="glaze-primary-button mt-6 inline-flex min-h-12 items-center gap-2 rounded-full px-5 text-[10px] font-semibold uppercase tracking-[.12em]"><LoaderCircle size={16} /> Retry loading PDF</button></div></AdminShell>;

  return <AdminShell><div className="mx-auto max-w-6xl space-y-4">
    <section className="rounded-[1.8rem] bg-[var(--cocoa)] px-5 py-5 text-[var(--cream-light)] shadow-[0_16px_42px_rgba(74,46,28,.13)] sm:px-7 sm:py-8">
      <p className="glaze-eyebrow text-[var(--honey)]">Manual tax invoice</p>
      <h1 className="mt-2 font-display text-4xl leading-none sm:text-5xl">Create once. Share with confidence.</h1>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-white/65">For offline, WhatsApp, and phone orders. This creates an independent tax invoice - it never creates a Razorpay order or sends a customer notification.</p>
    </section>

    <section className="rounded-[1.6rem] bg-[var(--cream-white)] p-4 sm:p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="glaze-eyebrow text-[var(--caramel)]">Serial number</p>
          <h2 className="mt-1 font-display text-2xl sm:text-3xl">Invoice Serial Number Sequence</h2>
        </div>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.4fr_auto] lg:items-end">
        <div className="rounded-2xl bg-[#f4ebdf] px-4 py-3">
          <p className="text-[11px] font-medium uppercase tracking-[.08em] text-[var(--cocoa)]/60">Current / Last Issued SI Number</p>
          <p className="mt-1 font-display text-2xl leading-none text-[var(--cocoa)]">{sequenceLoading ? "..." : sequence ? sequence.lastIssuedSerialNumber : "—"}</p>
        </div>
        <div className="rounded-2xl bg-[#f4ebdf] px-4 py-3">
          <p className="text-[11px] font-medium uppercase tracking-[.08em] text-[var(--cocoa)]/60">Next SI Number</p>
          <p className="mt-1 font-display text-2xl leading-none text-[var(--cocoa)]">{sequenceLoading ? "..." : sequence ? sequence.nextSerialNumber : "—"}</p>
        </div>
        <label className="grid gap-1.5 text-sm font-medium">
          Set Next SI Number
          <input
            type="number"
            min="1"
            step="1"
            inputMode="numeric"
            value={nextSerialInput}
            onChange={(event) => {
              setNextSerialInput(event.target.value);
              setSequenceError("");
              setSequenceSuccess("");
            }}
            className="glaze-field h-11 px-3"
            placeholder="e.g. 281"
            disabled={sequenceLoading || isSavingSequence}
          />
        </label>
        <button
          type="button"
          onClick={() => void saveNextSerialNumber()}
          disabled={sequenceLoading || isSavingSequence}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[var(--cocoa)] px-5 text-[10px] font-semibold uppercase tracking-[.12em] text-white disabled:cursor-not-allowed disabled:opacity-45"
        >
          {isSavingSequence ? <><LoaderCircle size={15} className="animate-spin" /> Saving...</> : "Save / Update"}
        </button>
      </div>
      {sequenceError && <p role="alert" className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">{sequenceError}</p>}
      {sequenceSuccess && <p role="status" className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{sequenceSuccess}</p>}
    </section>

    {catalogueError && <p role="status" className="rounded-2xl bg-red-50 px-4 py-3 text-sm leading-6 text-red-800">{catalogueError}</p>}
    {formError && <p role="status" className="rounded-2xl bg-red-50 px-4 py-3 text-sm leading-6 text-red-800">{formError}</p>}

    <form onSubmit={generateInvoice} className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_21rem]">
      <div className="space-y-5">
        <section className="rounded-[1.6rem] bg-[var(--cream-white)] p-4 sm:p-6">
          <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="glaze-eyebrow text-[var(--caramel)]">Customer</p><h2 className="mt-1 font-display text-3xl">Invoice details</h2></div><span className="rounded-full bg-[#f4ebdf] px-3 py-1.5 text-[8px] font-semibold uppercase tracking-[.12em] text-[var(--cocoa)]/60">Tax invoice</span></div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1.5 text-sm font-medium">Customer name<input required value={customerName} onChange={(event) => setCustomerName(event.target.value)} className="glaze-field h-11 px-3" autoComplete="name" /></label>
            <label className="grid gap-1.5 text-sm font-medium">Phone number<input required value={customerPhone} onChange={(event) => setCustomerPhone(event.target.value)} className="glaze-field h-11 px-3" inputMode="tel" autoComplete="tel" placeholder="Include country code for direct WhatsApp link" /></label>
            <label className="grid gap-1.5 text-sm font-medium">Order source<select value={source} onChange={(event) => setSource(event.target.value)} className="glaze-field h-11 px-3"><option value="OFFLINE">Offline / in person</option><option value="WHATSAPP">WhatsApp order</option><option value="PHONE">Phone order</option></select></label>
            <label className="grid gap-1.5 text-sm font-medium">Supply type<select value={supplyType} onChange={(event) => setSupplyType(event.target.value as "INTRA_STATE" | "INTER_STATE")} className="glaze-field h-11 px-3"><option value="INTRA_STATE">Intra-state - CGST + SGST</option><option value="INTER_STATE">Inter-state - IGST</option></select></label>
          </div>
          <details className="mt-4 rounded-2xl bg-[#f4ebdf] px-4 py-3"><summary className="cursor-pointer text-sm font-medium">Optional billing information</summary><div className="mt-4 grid gap-3 sm:grid-cols-2"><label className="grid gap-1.5 text-sm font-medium">Email<input value={customerEmail} onChange={(event) => setCustomerEmail(event.target.value)} className="glaze-field h-11 px-3" type="email" autoComplete="email" /></label><label className="grid gap-1.5 text-sm font-medium">Customer GSTIN<input value={customerGstin} onChange={(event) => setCustomerGstin(event.target.value.toUpperCase())} className="glaze-field h-11 px-3" maxLength={15} /></label><label className="grid gap-1.5 text-sm font-medium sm:col-span-2">Billing / delivery address<textarea value={billingAddress} onChange={(event) => setBillingAddress(event.target.value)} className="glaze-field min-h-24 px-3 py-2" /></label></div></details>
        </section>

        <section className="rounded-[1.6rem] bg-[var(--cream-white)] p-4 sm:p-6">
          <div className="flex items-end justify-between gap-3"><div><p className="glaze-eyebrow text-[var(--caramel)]">Line items</p><h2 className="mt-1 font-display text-3xl">What&apos;s on the invoice</h2></div><button type="button" onClick={() => setItems((current) => [...current, newItem()])} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--cocoa)] px-4 text-[9px] font-semibold uppercase tracking-[.12em] text-white"><Plus size={15} /> Add item</button></div>
          <p className="mt-3 text-sm leading-6 text-[var(--cocoa)]/60">Known cake and safe biscuit classifications fill automatically. For custom items, choose one of the approved HSN categories and confirm the GST rate before generating the invoice.</p>
          <div className="mt-5 space-y-4">{items.map((item, index) => {
            const selectedProduct = catalogue.find((product) => product.id === item.productId);
            const hasKnownClassification = Boolean(selectedProduct?.hsnCode && selectedProduct.gstRate !== null);
            return <fieldset key={item.id} className="rounded-2xl border border-[var(--cocoa)]/10 bg-[#fffaf4] p-3 sm:p-4"><legend className="px-1 text-[8px] font-semibold uppercase tracking-[.13em] text-[var(--caramel)]">Item {index + 1}</legend><div className="grid gap-3 lg:grid-cols-12"><label className="grid gap-1.5 text-sm font-medium lg:col-span-5">Catalogue product or custom<select value={item.productId} onChange={(event) => chooseProduct(item.id, event.target.value)} className="glaze-field h-11 px-3"><option value="">Custom item</option>{catalogue.map((product) => <option key={product.id} value={product.id}>{product.name} - {money(product.price)}</option>)}</select></label><label className="grid gap-1.5 text-sm font-medium lg:col-span-4">Description<input required value={item.description} onChange={(event) => updateItem(item.id, { description: event.target.value })} className="glaze-field h-11 px-3" /></label><label className="grid gap-1.5 text-sm font-medium lg:col-span-1">Qty<input required value={item.quantity} onChange={(event) => updateItem(item.id, { quantity: Math.max(1, toWholeRupees(event.target.value)) })} className="glaze-field h-11 px-3" type="number" min="1" inputMode="numeric" /></label><label className="grid gap-1.5 text-sm font-medium lg:col-span-2">Unit price<input required value={item.unitPrice || ""} onChange={(event) => updateItem(item.id, { unitPrice: toWholeRupees(event.target.value) })} className="glaze-field h-11 px-3" type="number" min="0" inputMode="numeric" /></label><label className="grid gap-1.5 text-sm font-medium lg:col-span-4">HSN classification<select required value={item.hsnCode} onChange={(event) => updateItem(item.id, { hsnCode: event.target.value })} className="glaze-field h-11 px-3" disabled={hasKnownClassification}><option value="">Choose HSN category</option>{knownTaxClassifications.map((classification) => <option key={classification.hsnCode} value={classification.hsnCode}>{classification.label} — {displayHsn(classification.hsnCode)}</option>)}</select></label><label className="grid gap-1.5 text-sm font-medium lg:col-span-4">GST rate<select value={item.gstRate} onChange={(event) => updateItem(item.id, { gstRate: event.target.value === "" ? "" : Number(event.target.value) })} className="glaze-field h-11 px-3" disabled={hasKnownClassification}><option value="">Choose rate</option>{gstRates.map((rate) => <option key={rate} value={rate}>{rate}%</option>)}</select></label><div className="flex items-end lg:col-span-4"><div className="flex min-h-11 w-full items-center justify-between rounded-xl bg-[#f4ebdf] px-3 text-sm"><span>{hasKnownClassification ? "Catalogue classification" : "Owner-selected classification"}</span>{items.length > 1 && <button type="button" onClick={() => setItems((current) => current.filter((candidate) => candidate.id !== item.id))} className="grid h-8 w-8 place-items-center rounded-full text-[#9b4e35] hover:bg-white" aria-label={`Remove item ${index + 1}`}><Trash2 size={15} /></button>}</div></div></div>{!hasKnownClassification && <p className="mt-3 text-xs leading-5 text-[#9b4e35]">No automatic classification was assigned. Choose the correct HSN category and GST rate before creating this tax invoice.</p>}</fieldset>;
          })}</div>
        </section>
      </div>

      <aside className="space-y-5 xl:sticky xl:top-24 xl:self-start">
        <section className="rounded-[1.6rem] bg-[var(--cream-white)] p-5"><p className="glaze-eyebrow text-[var(--caramel)]">Adjustments</p><h2 className="mt-1 font-display text-3xl">Final calculation</h2><div className="mt-5 grid gap-3"><label className="grid gap-1.5 text-sm font-medium">Discount<input value={discount || ""} onChange={(event) => setDiscount(toWholeRupees(event.target.value))} className="glaze-field h-11 px-3" type="number" min="0" inputMode="numeric" /></label><label className="grid gap-1.5 text-sm font-medium">Delivery charge<input value={deliveryCharge || ""} onChange={(event) => setDeliveryCharge(toWholeRupees(event.target.value))} className="glaze-field h-11 px-3" type="number" min="0" inputMode="numeric" /></label>{deliveryCharge > 0 && <label className="grid gap-1.5 text-sm font-medium">Delivery GST rate<select value={deliveryGstRate} onChange={(event) => setDeliveryGstRate(event.target.value === "" ? "" : Number(event.target.value))} className="glaze-field h-11 px-3"><option value="">Use item rate when uniform</option>{gstRates.map((rate) => <option key={rate} value={rate}>{rate}%</option>)}</select></label>}</div>
          {calculation.totals ? <div className="mt-5 space-y-2 border-t border-[var(--cocoa)]/10 pt-4 text-sm"><div className="flex justify-between"><span>Subtotal</span><span>{money(calculation.totals.subtotal)}</span></div><div className="flex justify-between"><span>Discount</span><span>- {money(calculation.totals.discount)}</span></div><div className="flex justify-between"><span>Taxable amount</span><span>{money(calculation.totals.taxableAmount)}</span></div><div className="flex justify-between"><span>Delivery</span><span>{money(calculation.totals.deliveryCharge)}</span></div>{calculation.totals.cgst > 0 && <div className="flex justify-between"><span>CGST</span><span>{money(calculation.totals.cgst)}</span></div>}{calculation.totals.sgst > 0 && <div className="flex justify-between"><span>SGST</span><span>{money(calculation.totals.sgst)}</span></div>}{calculation.totals.igst > 0 && <div className="flex justify-between"><span>IGST</span><span>{money(calculation.totals.igst)}</span></div>}<div className="flex justify-between"><span>Total GST</span><span>{money(calculation.totals.totalGst)}</span></div><div className="mt-3 flex justify-between rounded-2xl bg-[#f4ebdf] px-3 py-3 font-display text-2xl"><span>Total</span><span>{money(calculation.totals.grandTotal)}</span></div></div> : <p className="mt-5 rounded-2xl bg-[#fdf0eb] p-3 text-sm leading-6 text-[#9b4e35]">{calculation.error || "Complete every item to calculate tax."}</p>}
          <button disabled={isGenerating || !calculation.totals} className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[var(--cocoa)] px-4 text-[10px] font-semibold uppercase tracking-[.13em] text-white disabled:cursor-not-allowed disabled:opacity-45">{isGenerating ? <><LoaderCircle size={16} className="animate-spin" /> Generating tax invoice</> : <><FileText size={16} /> Generate tax invoice</>}</button></section>

      </aside>
    </form>
  </div></AdminShell>;
}
