
import "server-only";

import PDFDocument from "pdfkit";
import SVGtoPDF from "svg-to-pdfkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import type { ManualInvoiceSource } from "@prisma/client";
import type { ManualInvoiceTotals } from "@/lib/commerce/manualInvoice";
import type { OrderRecord } from "@/types/product";

const C = {
  brown: "#4B3023",
  dark: "#38251C",
  muted: "#817367",
  cream: "#FBF1E9",
  creamDark: "#F0E6DC",
  blueGrey: "#E4ECEE",
  blueLine: "#B6C9CE",
  border: "#DDD2C8",
  white: "#FFFFFF",
};

const BUSINESS = {
  name: "Glaze Bakehouse",
  tagline: "CAKES  •  DESSERTS  •  CUSTOM ORDERS",
  city: "Mysuru, Karnataka",
  phone: "9606214939",
  email: "",
  gstin: "29BESPY2861N1Z8",
};

const PAGE = {
  left: 42,
  right: 553,
  width: 511,
  bottom: 785,
};

function money(value: number) {
  return `Rs. ${Number(value || 0).toFixed(2)}`;
}

function displayHsnCode(value?: string | null) {
  if (!value) return "Unclassified";
  return value.replace(/^(\d{4})(\d{2})(\d{2})$/, "$1 $2 $3");
}

function line(
  doc: PDFKit.PDFDocument,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color = C.border
) {
  doc.save();
  doc.moveTo(x1, y1).lineTo(x2, y2).lineWidth(0.6).stroke(color);
  doc.restore();
}

function panel(
  doc: PDFKit.PDFDocument,
  x: number,
  y: number,
  width: number,
  height: number,
  color: string
) {
  doc.save();
  doc.rect(x, y, width, height).fill(color);
  doc.restore();
}

function drawTableHeader(doc: PDFKit.PDFDocument, y: number) {
  const x = PAGE.left;
  const width = PAGE.width;

  panel(doc, x, y, width, 27, C.creamDark);

  doc.font("Helvetica-Bold").fontSize(8).fillColor(C.brown);

  doc.text("#", 49, y + 9, { width: 20 });
  doc.text("ITEM DESCRIPTION", 76, y + 9, { width: 196 });
  doc.text("HSN", 277, y + 9, { width: 58, align: "center" });
  doc.text("QTY", 342, y + 9, { width: 35, align: "center" });
  doc.text("RATE", 386, y + 9, { width: 72, align: "right" });
  doc.text("AMOUNT", 466, y + 9, { width: 79, align: "right" });

  return y + 27;
}

type InvoicePdfItem = {
  description: string;
  quantity: number;
  unitPrice: number;
  hsnCode?: string | null;
  gstRate?: number | null;
  selectedOptions?: Record<string, string>;
};

type InvoicePdfData = {
  invoiceNumber: string;
  serialNumber?: number | null;
  invoiceIssuedAt: string;
  customer: {
    name: string;
    phone: string;
    email?: string | null;
    address?: string | null;
    gstin?: string | null;
  };
  detailsHeading: string;
  referenceLabel: string;
  reference: string;
  sourceLabel: string;
  paymentLabel: string;
  fulfilmentLabel: string;
  items: InvoicePdfItem[];
  subtotal: number;
  discount: number;
  taxableAmount: number;
  deliveryCharge: number;
  deliveryGstRate: number;
  cgst: number;
  sgst: number;
  igst: number;
  totalGst: number;
  grandTotal: number;
  totalLabel: string;
};

export type ManualInvoicePdfInput = {
  invoiceNumber: string;
  serialNumber?: number | null;
  invoiceIssuedAt: string;
  source: ManualInvoiceSource;
  customer: InvoicePdfData["customer"];
  supplyType: "INTRA_STATE" | "INTER_STATE";
  totals: ManualInvoiceTotals;
};

function manualSourceLabel(source: ManualInvoiceSource) {
  if (source === "WHATSAPP") return "Manual WhatsApp order";
  if (source === "PHONE") return "Manual phone order";
  return "Manual offline order";
}

function onlineInvoicePdfData(order: OrderRecord): InvoicePdfData {
  const delivery = order.delivery as unknown as Record<string, unknown>;
  return {
    invoiceNumber: order.invoiceNumber ?? "",
    invoiceIssuedAt: order.invoiceIssuedAt ?? order.createdAt,
    customer: {
      name: order.customer.fullName,
      phone: order.customer.whatsapp,
      email: order.customer.email || null,
      address: typeof delivery.address === "string" ? delivery.address : null,
    },
    detailsHeading: "ORDER DETAILS",
    referenceLabel: "Order ID",
    reference: order.orderNumber,
    sourceLabel: "Website order",
    paymentLabel: `Payment: ${order.paymentProvider ?? "Online"} / PAID`,
    fulfilmentLabel: delivery.deliveryDate
      ? `Delivery / pickup: ${delivery.deliveryDate} ${delivery.deliveryTime ?? ""}`
      : "Delivery / pickup: As confirmed",
    items: order.items.map((item) => ({
      description: item.productName,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      hsnCode: item.hsnCode ?? null,
      gstRate: item.gstRate ?? null,
      selectedOptions: item.selectedOptions,
    })),
    subtotal: order.subtotal,
    discount: 0,
    taxableAmount: order.subtotal,
    deliveryCharge: order.deliveryCharge,
    deliveryGstRate: 0,
    cgst: order.cgst,
    sgst: order.sgst,
    igst: 0,
    totalGst: order.totalGst,
    grandTotal: order.total,
    totalLabel: "TOTAL PAID",
  };
}

function manualInvoicePdfData(input: ManualInvoicePdfInput): InvoicePdfData {
  return {
    invoiceNumber: input.invoiceNumber,
    serialNumber: input.serialNumber ?? null,
    invoiceIssuedAt: input.invoiceIssuedAt,
    customer: input.customer,
    detailsHeading: "INVOICE DETAILS",
    referenceLabel: "Order source",
    reference: manualSourceLabel(input.source),
    sourceLabel: "Manual tax invoice",
    paymentLabel: "Payment: Recorded offline (not Razorpay)",
    fulfilmentLabel: input.supplyType === "INTER_STATE" ? "Tax: IGST (inter-state supply)" : "Tax: CGST + SGST (intra-state supply)",
    items: input.totals.items.map((item) => ({
      description: item.description,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      hsnCode: item.hsnCode,
      gstRate: item.gstRate,
    })),
    subtotal: input.totals.subtotal,
    discount: input.totals.discount,
    taxableAmount: input.totals.taxableAmount,
    deliveryCharge: input.totals.deliveryCharge,
    deliveryGstRate: input.totals.deliveryGstRate,
    cgst: input.totals.cgst,
    sgst: input.totals.sgst,
    igst: input.totals.igst,
    totalGst: input.totals.totalGst,
    grandTotal: input.totals.grandTotal,
    totalLabel: "INVOICE TOTAL",
  };
}

function drawFooter(doc: PDFKit.PDFDocument) {
  // Keep the caption inside PDFKit's configured content area. At the former
  // position (806) PDFKit created a second page solely for this text.
  const y = 765;

  line(doc, PAGE.left, y, PAGE.right, y);

  doc.font("Helvetica")
    .fontSize(7.5)
    .fillColor(C.muted)
    .text(
      "Glaze Bakehouse  •  Mysuru, Karnataka  •  Thank you for supporting our bakehouse",
      PAGE.left,
      y + 10,
      { width: PAGE.width, align: "center" }
    );
}

export async function generateInvoicePdf(
  order: OrderRecord
): Promise<Buffer> {
  if (!order.invoiceNumber) {
    throw new Error("Invoice number has not been issued.");
  }

  if (order.paymentStatus !== "PAID") {
    throw new Error("Cannot generate an invoice for an unpaid order.");
  }

  return renderInvoicePdf(onlineInvoicePdfData(order));
}

/** Generates the same approved layout for a persisted manual tax invoice. */
export async function generateManualInvoicePdf(input: ManualInvoicePdfInput): Promise<Buffer> {
  return renderInvoicePdf(manualInvoicePdfData(input));
}

async function renderInvoicePdf(invoice: InvoicePdfData): Promise<Buffer> {

  const logoPath = path.join(
    process.cwd(),
    "public",
    "brand",
    "logo.svg"
  );

  const logoSvg = readFileSync(logoPath, "utf8");

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      margins: {
        top: 38,
        bottom: 48,
        left: PAGE.left,
        right: 42,
      },
      bufferPages: true,
      info: {
        Title: `Invoice ${invoice.invoiceNumber}`,
        Author: BUSINESS.name,
      },
    });

    const chunks: Buffer[] = [];

    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    // HEADER
    panel(doc, PAGE.left, 38, PAGE.width, 103, C.cream);

    SVGtoPDF(doc, logoSvg, 49, 47, {
  width: 91,
  height: 82,
  preserveAspectRatio: "xMidYMid meet",
});

    doc.font("Helvetica-Bold")
      .fontSize(18)
      .fillColor(C.brown)
      .text(BUSINESS.name, 145, 53);

    doc.font("Helvetica")
      .fontSize(7.5)
      .fillColor(C.muted)
      .text(BUSINESS.tagline, 145, 79)
      .text(BUSINESS.city, 145, 94)
      .text(`Phone: ${BUSINESS.phone}`, 145, 107)
      .text(`GSTIN: ${BUSINESS.gstin}`, 145, 120);

    doc.font("Helvetica-Bold")
      .fontSize(14)
      .fillColor(C.brown)
      .text("TAX INVOICE", 365, 53, {
        width: 174,
        align: "right",
      });

    const invoiceDate = new Date(invoice.invoiceIssuedAt).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });

    doc.font("Helvetica")
      .fontSize(8)
      .fillColor(C.dark)
      .text(`Invoice No.: ${invoice.invoiceNumber}`, 345, invoice.serialNumber != null ? 77 : 82, {
        width: 194,
        align: "right",
      })
      .text(
        invoice.serialNumber != null ? `SI No.: ${invoice.serialNumber}` : `Invoice Date: ${invoiceDate}`,
        345,
        invoice.serialNumber != null ? 90 : 97,
        {
          width: 194,
          align: "right",
        }
      )
      .text(
        invoice.serialNumber != null ? `Invoice Date: ${invoiceDate}` : invoice.sourceLabel,
        345,
        invoice.serialNumber != null ? 103 : 112,
        {
          width: 194,
          align: "right",
        }
      );

    if (invoice.serialNumber != null) {
      doc.font("Helvetica")
        .fontSize(8)
        .fillColor(C.dark)
        .text(invoice.sourceLabel, 345, 116, {
          width: 194,
          align: "right",
        });
    }

    line(doc, 53, 153, 542, 153, C.blueLine);

    // CUSTOMER AND ORDER DETAILS
    const infoY = 169;
    const infoHeight = 104;
    const gap = 10;
    const columnWidth = (PAGE.width - gap) / 2;

    panel(doc, PAGE.left, infoY, columnWidth, infoHeight, C.cream);
    panel(
      doc,
      PAGE.left + columnWidth + gap,
      infoY,
      columnWidth,
      infoHeight,
      C.blueGrey
    );

    doc.font("Helvetica-Bold")
      .fontSize(8.5)
      .fillColor(C.brown)
      .text("BILLED TO", 53, 181)
      .text(invoice.detailsHeading, 313, 181);

    const customerLines = [
      invoice.customer.name,
      invoice.customer.phone,
      invoice.customer.email || "Email not provided",
      invoice.customer.address || "Billing / delivery address not provided",
      invoice.customer.gstin ? `GSTIN: ${invoice.customer.gstin}` : "",
    ];

    doc.font("Helvetica")
      .fontSize(8)
      .fillColor(C.dark);

    customerLines.forEach((value, index) => {
      doc.text(String(value), 53, 198 + index * 13, {
        width: 235,
        height: 12,
        ellipsis: true,
      });
    });

    const orderLines = [
      `${invoice.referenceLabel}: ${invoice.reference}`,
      invoice.paymentLabel,
      invoice.fulfilmentLabel,
    ];

    orderLines.forEach((value, index) => {
      doc.text(value, 313, 198 + index * 13, {
        width: 225,
        height: 12,
        ellipsis: true,
      });
    });

    // ITEMS TABLE
    const tableX = PAGE.left;
    const tableWidth = PAGE.width;
    const descriptionX = 76;
    const descriptionWidth = 196;

    let y = drawTableHeader(doc, 292);

    invoice.items.forEach((item, index) => {
      const options = item.selectedOptions
        ? Object.entries(item.selectedOptions)
            .filter(([, value]) => Boolean(value))
            .map(([key, value]) => `${key}: ${value}`)
            .join(" • ")
        : "";

      const description = options
        ? `${item.description}\n${options}`
        : item.description;

      doc.font("Helvetica-Bold").fontSize(8.5);

      const nameHeight = doc.heightOfString(item.description, {
        width: descriptionWidth,
        lineGap: 2,
      });

      doc.font("Helvetica").fontSize(7.2);

      const optionsHeight = options
        ? doc.heightOfString(options, {
            width: descriptionWidth,
            lineGap: 2,
          })
        : 0;

      const rowHeight = Math.max(
        31,
        nameHeight + optionsHeight + (options ? 13 : 8)
      );

      // Keep every row intact. Repeat the table header after a page break.
      if (y + rowHeight > PAGE.bottom - 20) {
        drawFooter(doc);
        doc.addPage();
        y = drawTableHeader(doc, 48);
      }

      const topPadding = 9;

      doc.font("Helvetica")
        .fontSize(8)
        .fillColor(C.dark)
        .text(String(index + 1), 49, y + topPadding, {
          width: 20,
          align: "left",
        });

      doc.font("Helvetica-Bold")
        .fontSize(8.5)
        .fillColor(C.dark)
        .text(item.description, descriptionX, y + topPadding, {
          width: descriptionWidth,
          lineGap: 2,
        });

      if (options) {
        doc.font("Helvetica")
          .fontSize(7.2)
          .fillColor(C.muted)
          .text(options, descriptionX, y + topPadding + nameHeight + 2, {
            width: descriptionWidth,
            lineGap: 2,
          });
      }

      // Fixed numeric columns: all values are right-aligned.
      doc.font("Helvetica")
        .fontSize(8)
        .fillColor(C.dark)
        .text(displayHsnCode(item.hsnCode), 277, y + topPadding, {
          width: 58,
          align: "center",
        })
        .text(String(item.quantity), 342, y + topPadding, {
          width: 35,
          align: "center",
        })
        .text(money(item.unitPrice), 386, y + topPadding, {
          width: 72,
          align: "right",
        })
        .text(
          money(item.unitPrice * item.quantity),
          466,
          y + topPadding,
          {
            width: 79,
            align: "right",
          }
        );

      y += rowHeight;

      line(doc, tableX, y, tableX + tableWidth, y);
    });

    // TOTALS: keep the entire summary together.
    const totalsRows = [
      ["Subtotal", money(invoice.subtotal)],
      ...(invoice.discount ? [["Discount", `- ${money(invoice.discount)}`]] : []),
      ["Taxable amount", money(invoice.taxableAmount)],
      ["Delivery charge", money(invoice.deliveryCharge)],
      ...(invoice.deliveryCharge && invoice.deliveryGstRate ? [[`Delivery GST rate (${invoice.deliveryGstRate}%)`, "Applied"]] : []),
      ...(invoice.cgst ? [["CGST", money(invoice.cgst)]] : []),
      ...(invoice.sgst ? [["SGST", money(invoice.sgst)]] : []),
      ...(invoice.igst ? [["IGST", money(invoice.igst)]] : []),
      ["Total GST", money(invoice.totalGst)],
    ];

    const totalsHeight = totalsRows.length * 19 + 43;

    if (y + totalsHeight > PAGE.bottom - 20) {
      drawFooter(doc);
      doc.addPage();
      y = 55;
    }

    y += 17;

    totalsRows.forEach(([label, value]) => {
      doc.font("Helvetica")
        .fontSize(8.5)
        .fillColor(C.dark)
        .text(label, 350, y, { width: 110 })
        .text(value, 465, y, {
          width: 80,
          align: "right",
        });

      y += 19;
    });

    y += 4;

    panel(doc, 330, y, 215, 29, C.creamDark);

    doc.font("Helvetica-Bold")
      .fontSize(9)
      .fillColor(C.brown)
      .text(invoice.totalLabel, 340, y + 10)
      .text(money(invoice.grandTotal), 455, y + 10, {
        width: 80,
        align: "right",
      });

    // THANK-YOU PANEL
    y += 48;

    if (y + 58 > PAGE.bottom - 5) {
      drawFooter(doc);
      doc.addPage();
      y = 65;
    }

    panel(doc, PAGE.left, y, PAGE.width, 58, C.cream);

    doc.font("Helvetica-Bold")
      .fontSize(10)
      .fillColor(C.brown)
      .text("Thank you for choosing Glaze Bakehouse.", 53, y + 11, {
        width: 489,
        align: "center",
      });

    doc.font("Helvetica")
      .fontSize(8)
      .fillColor(C.muted)
      .text(
        "Thank you for choosing Glaze Bakehouse. We hope you enjoy every bite.",
        53,
        y + 31,
        { width: 489, align: "center" }
      );

    // FOOTER
    drawFooter(doc);

    doc.end();
  });
}
