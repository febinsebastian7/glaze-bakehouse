import "server-only";

import {
  InvoiceSupplyType,
  ManualInvoiceSource,
  Prisma,
  ProductAvailability,
} from "@prisma/client";

import {
  calculateManualInvoiceTotals,
  type ManualInvoiceTaxItem,
} from "@/lib/commerce/manualInvoice";
import { GST_RATES, type GstSupplyType } from "@/lib/commerce/gst";
import { inferProductTaxClassification } from "@/lib/commerce/taxClassification";
import { prisma } from "@/lib/db/prisma";
import { reserveInvoiceNumber } from "@/lib/services/invoiceNumber";
import { generateManualInvoicePdf } from "@/lib/services/invoicePdf";
import { allocateNextManualSerialNumber } from "@/lib/services/manualInvoiceSequence";

type ManualInvoicePayload = Record<string, unknown>;

export type ManualInvoiceCatalogueProduct = {
  id: string;
  name: string;
  description: string;
  price: number;
  category: "cake" | "dessert";
  hsnCode: string | null;
  gstRate: number | null;
};

type ValidatedManualInvoice = {
  source: ManualInvoiceSource;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  billingAddress: string | null;
  customerGstin: string | null;
  supplyType: InvoiceSupplyType;
  items: ManualInvoiceTaxItem[];
  discount: number;
  deliveryCharge: number;
  deliveryGstRate: number;
};

const hsnPattern = /^\d{4,8}$/;
const gstinPattern = /^[0-9A-Z]{15}$/;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phonePattern = /^[+()\-\s\d]{7,30}$/;

function requiredText(value: unknown, label: string, maximum: number) {
  if (typeof value !== "string" || !value.trim()) throw new Error(`${label} is required.`);
  const trimmed = value.trim();
  if (trimmed.length > maximum) throw new Error(`${label} is too long.`);
  return trimmed;
}

function optionalText(value: unknown, label: string, maximum: number) {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") throw new Error(`${label} must be text.`);
  const trimmed = value.trim();
  if (trimmed.length > maximum) throw new Error(`${label} is too long.`);
  return trimmed || null;
}

function wholeNumber(value: unknown, label: string, minimum = 0) {
  if (typeof value !== "number" || !Number.isInteger(value) || value < minimum) {
    throw new Error(`${label} must be a whole number.`);
  }
  return value;
}

function gstRate(value: unknown, label: string) {
  const rate = wholeNumber(value, label);
  if (!GST_RATES.includes(rate as (typeof GST_RATES)[number])) {
    throw new Error(`${label} must use a supported GST rate.`);
  }
  return rate;
}

function source(value: unknown) {
  if (value === "WHATSAPP") return ManualInvoiceSource.WHATSAPP;
  if (value === "PHONE") return ManualInvoiceSource.PHONE;
  return ManualInvoiceSource.OFFLINE;
}

function supplyType(value: unknown) {
  if (value === "INTER_STATE") return InvoiceSupplyType.INTER_STATE;
  if (value === "INTRA_STATE") return InvoiceSupplyType.INTRA_STATE;
  throw new Error("Select whether this is an intra-state or inter-state supply.");
}

function hsnCode(value: unknown) {
  if (typeof value !== "string" || !hsnPattern.test(value.trim())) {
    throw new Error("Each item needs a valid 4 to 8 digit HSN classification.");
  }
  return value.trim();
}

function productId(value: unknown) {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string" || value.length > 64) throw new Error("An item product reference is invalid.");
  return value;
}

async function validateManualInvoicePayload(
  value: unknown,
  transaction: Prisma.TransactionClient
): Promise<ValidatedManualInvoice> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("An invoice payload is required.");
  }

  const payload = value as ManualInvoicePayload;
  const customerName = requiredText(payload.customerName, "Customer name", 120);
  const customerPhone = requiredText(payload.customerPhone, "Customer phone number", 30);
  if (!phonePattern.test(customerPhone)) throw new Error("Enter a valid customer phone number.");

  const customerEmail = optionalText(payload.customerEmail, "Customer email", 254)?.toLowerCase() ?? null;
  if (customerEmail && !emailPattern.test(customerEmail)) throw new Error("Enter a valid customer email address.");

  const customerGstin = optionalText(payload.customerGstin, "Customer GSTIN", 15)?.toUpperCase() ?? null;
  if (customerGstin && !gstinPattern.test(customerGstin)) throw new Error("Customer GSTIN must be 15 uppercase letters or numbers.");

  if (!Array.isArray(payload.items) || payload.items.length < 1 || payload.items.length > 50) {
    throw new Error("Add between one and fifty invoice items.");
  }

  const rawItems = payload.items.map((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) throw new Error("An invoice item is invalid.");
    const line = item as Record<string, unknown>;
    return {
      productId: productId(line.productId),
      description: optionalText(line.description, "Item description", 300),
      quantity: wholeNumber(line.quantity, "Item quantity", 1),
      unitPrice: wholeNumber(line.unitPrice, "Item unit price"),
      hsnCode: line.hsnCode,
      gstRate: line.gstRate,
    };
  });

  const selectedProductIds = rawItems.flatMap((item) => item.productId ? [item.productId] : []);
  const products = selectedProductIds.length
    ? await transaction.product.findMany({
      where: { id: { in: selectedProductIds } },
      select: { id: true, name: true, description: true, category: true, availability: true },
    })
    : [];
  const productsById = new Map(products.map((product) => [product.id, product]));

  const items = rawItems.map((item) => {
    const product = item.productId ? productsById.get(item.productId) : undefined;
    if (item.productId && !product) throw new Error("One selected catalogue product no longer exists.");
    if (product && product.availability === ProductAvailability.HIDDEN) {
      throw new Error("Hidden catalogue products cannot be used on an invoice.");
    }

    const productClassification = product ? inferProductTaxClassification(product) : null;
    const description = item.description ?? product?.name;
    if (!description) throw new Error("Each item needs a description.");

    return {
      productId: product?.id,
      description,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      hsnCode: productClassification?.hsnCode ?? hsnCode(item.hsnCode),
      gstRate: productClassification?.gstRate ?? gstRate(item.gstRate, "Each item"),
    };
  });

  const discount = wholeNumber(payload.discount ?? 0, "Discount");
  const deliveryCharge = wholeNumber(payload.deliveryCharge ?? 0, "Delivery charge");
  const requestedDeliveryRate = payload.deliveryGstRate;
  const itemRates = new Set(items.map((item) => item.gstRate));
  const deliveryGstRate = deliveryCharge === 0
    ? 0
    : requestedDeliveryRate === undefined || requestedDeliveryRate === null
      ? itemRates.size === 1
        ? [...itemRates][0]
        : (() => { throw new Error("Select the applicable GST rate for delivery when items use different rates."); })()
      : gstRate(requestedDeliveryRate, "Delivery charge");

  return {
    source: source(payload.source),
    customerName,
    customerPhone,
    customerEmail,
    billingAddress: optionalText(payload.billingAddress, "Billing or delivery address", 600),
    customerGstin,
    supplyType: supplyType(payload.supplyType),
    items,
    discount,
    deliveryCharge,
    deliveryGstRate,
  };
}

export async function listManualInvoiceCatalogue(): Promise<ManualInvoiceCatalogueProduct[]> {
  const products = await prisma.product.findMany({
    where: { availability: { not: ProductAvailability.HIDDEN } },
    select: { id: true, name: true, description: true, price: true, category: true },
    orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }],
  });

  return products.map((product) => {
    const classification = inferProductTaxClassification(product);
    return {
      id: product.id,
      name: product.name,
      description: product.description,
      price: product.price,
      category: product.category === "CAKE" ? "cake" : "dessert",
      hsnCode: classification?.hsnCode ?? null,
      gstRate: classification?.gstRate ?? null,
    };
  });
}

export async function createManualInvoice(value: unknown, createdByUid: string) {
  return prisma.$transaction(async (transaction) => {
    const input = await validateManualInvoicePayload(value, transaction);
    const totals = calculateManualInvoiceTotals({
      items: input.items,
      discount: input.discount,
      deliveryCharge: input.deliveryCharge,
      deliveryGstRate: input.deliveryGstRate,
      supplyType: input.supplyType as GstSupplyType,
    });
    const issuedAt = new Date();
    const sequence = await reserveInvoiceNumber(transaction, issuedAt);
    const serialNumber = await allocateNextManualSerialNumber(transaction);
    const pdf = await generateManualInvoicePdf({
      invoiceNumber: sequence.invoiceNumber,
      serialNumber,
      invoiceIssuedAt: issuedAt.toISOString(),
      source: input.source,
      customer: {
        name: input.customerName,
        phone: input.customerPhone,
        email: input.customerEmail,
        address: input.billingAddress,
        gstin: input.customerGstin,
      },
      supplyType: input.supplyType,
      totals,
    });

    const invoice = await transaction.manualInvoice.create({
      data: {
        invoiceNumber: sequence.invoiceNumber,
        serialNumber,
        financialYear: sequence.financialYear,
        source: input.source,
        customerName: input.customerName,
        customerPhone: input.customerPhone,
        customerEmail: input.customerEmail,
        billingAddress: input.billingAddress,
        customerGstin: input.customerGstin,
        supplyType: input.supplyType,
        subtotal: totals.subtotal,
        discount: totals.discount,
        taxableAmount: totals.taxableAmount,
        deliveryCharge: totals.deliveryCharge,
        deliveryGstRate: totals.deliveryGstRate,
        deliveryCgst: totals.deliveryCgst,
        deliverySgst: totals.deliverySgst,
        deliveryIgst: totals.deliveryIgst,
        cgst: totals.cgst,
        sgst: totals.sgst,
        igst: totals.igst,
        totalGst: totals.totalGst,
        grandTotal: totals.grandTotal,
        pdf,
        pdfGeneratedAt: issuedAt,
        createdByUid,
        items: {
          create: totals.items.map((item) => ({
            productId: item.productId ?? null,
            description: item.description,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            lineSubtotal: item.lineSubtotal,
            discountAmount: item.discountAmount,
            taxableAmount: item.taxableAmount,
            hsnCode: item.hsnCode,
            gstRate: item.gstRate,
            cgst: item.cgst,
            sgst: item.sgst,
            igst: item.igst,
            totalGst: item.totalGst,
            lineTotal: item.lineTotal,
          })),
        },
      },
      select: { id: true, invoiceNumber: true, serialNumber: true, customerPhone: true },
    });

    return invoice;
  });
}

export async function getManualInvoicePdf(id: string) {
  return prisma.manualInvoice.findUnique({
    where: { id },
    select: { invoiceNumber: true, pdf: true },
  });
}
