
import "server-only";

import PDFDocument from "pdfkit";
import SVGtoPDF from "svg-to-pdfkit";
import { readFileSync } from "node:fs";
import path from "node:path";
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
  doc.text("ITEM DESCRIPTION", 76, y + 9, { width: 235 });
  doc.text("QTY", 324, y + 9, { width: 35, align: "center" });
  doc.text("RATE", 375, y + 9, { width: 75, align: "right" });
  doc.text("AMOUNT", 464, y + 9, { width: 81, align: "right" });

  return y + 27;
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
        Title: `Invoice ${order.invoiceNumber}`,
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
      .text("ORDER INVOICE", 365, 53, {
        width: 174,
        align: "right",
      });

    const invoiceDate = new Date(
      order.invoiceIssuedAt ?? order.createdAt
    ).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });

    doc.font("Helvetica")
      .fontSize(8)
      .fillColor(C.dark)
      .text(`Invoice No.: ${order.invoiceNumber}`, 345, 82, {
        width: 194,
        align: "right",
      })
      .text(`Invoice Date: ${invoiceDate}`, 345, 97, {
        width: 194,
        align: "right",
      })
      .text("Payment Status: PAID", 345, 112, {
        width: 194,
        align: "right",
      });

    line(doc, 53, 153, 542, 153, C.blueLine);

    // CUSTOMER AND ORDER DETAILS
    const infoY = 169;
    const infoHeight = 91;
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
      .text("ORDER DETAILS", 313, 181);

    const delivery = order.delivery as unknown as Record<string, unknown>;

    const customerLines = [
      order.customer.fullName,
      order.customer.whatsapp,
      order.customer.email || "Email not provided",
      typeof delivery.address === "string"
        ? delivery.address
        : "Delivery address not available",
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
      `Order ID: ${order.orderNumber}`,
      `Payment method: ${order.paymentProvider ?? "Online"}`,
      `Payment reference: ${order.paymentId ?? "Not available"}`,
      `Delivery / pickup: ${
        delivery.deliveryDate
          ? `${delivery.deliveryDate} ${delivery.deliveryTime ?? ""}`
          : "As confirmed"
      }`,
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
    const descriptionWidth = 235;

    let y = drawTableHeader(doc, 279);

    order.items.forEach((item, index) => {
      const options = item.selectedOptions
        ? Object.entries(item.selectedOptions)
            .filter(([, value]) => Boolean(value))
            .map(([key, value]) => `${key}: ${value}`)
            .join(" • ")
        : "";

      const description = options
        ? `${item.productName}\n${options}`
        : item.productName;

      doc.font("Helvetica-Bold").fontSize(8.5);

      const nameHeight = doc.heightOfString(item.productName, {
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
        .text(item.productName, descriptionX, y + topPadding, {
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
        .text(String(item.quantity), 324, y + topPadding, {
          width: 35,
          align: "center",
        })
        .text(money(item.unitPrice), 375, y + topPadding, {
          width: 75,
          align: "right",
        })
        .text(
          money(item.unitPrice * item.quantity),
          464,
          y + topPadding,
          {
            width: 81,
            align: "right",
          }
        );

      y += rowHeight;

      line(doc, tableX, y, tableX + tableWidth, y);
    });

    // TOTALS: keep the entire summary together.
    const totalsRows = [
      ["Subtotal", money(order.subtotal)],
      ["Delivery charge", money(order.deliveryCharge)],
      [`CGST (${order.gstRate / 2}%)`, money(order.cgst)],
      [`SGST (${order.gstRate / 2}%)`, money(order.sgst)],
      ["Total GST", money(order.totalGst)],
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
      .text("TOTAL PAID", 340, y + 10)
      .text(money(order.total), 455, y + 10, {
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
      .text("Thank you for your order!", 53, y + 11, {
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
