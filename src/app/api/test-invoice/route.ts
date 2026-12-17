
import { NextResponse } from "next/server";
import { generateInvoicePdf } from "@/lib/services/invoicePdf";
import type { OrderRecord } from "@/types/product";

export const runtime = "nodejs";

export async function GET() {
  try {
    const sampleOrder = {
      id: "sample-order-001",
      orderNumber: "GB-20261217-0001",
      invoiceNumber: "GB/2026-27/00001",
      invoiceIssuedAt: new Date().toISOString(),
      invoiceEmailStatus: "NOT_SENT",
      invoiceEmailSentAt: null,
      invoiceEmailError: null,

      customer: {
        fullName: "Febin Sebastian",
        email: "febin@example.com",
        whatsapp: "+91 9876543210",
      },

      delivery: {
        fullName: "Febin Sebastian",
        whatsapp: "+91 9876543210",
        email: "febin@example.com",
        address: "JP Nagar, Mysuru, Karnataka",
      },

      items: [
        {
          productId: "cake-001",
          productName: "Chocolate Truffle Cake (1 kg)",
          quantity: 1,
          unitPrice: 900,
        },
        {
          productId: "cake-002",
          productName: "Belgian Chocolate Cupcake Box",
          quantity: 2,
          unitPrice: 150,
        },
      ],

      subtotal: 1200,
      cgst: 30,
      sgst: 30,
      totalGst: 60,
      gstRate: 5,
      deliveryCharge: 0,
      total: 1260,

      paymentStatus: "PAID",
      paymentProvider: "RAZORPAY",
      paymentId: "pay_sample123",
      status: "CONFIRMED",
      createdAt: new Date().toISOString(),
    } as unknown as OrderRecord;

    const pdf = await generateInvoicePdf(sampleOrder);

    return new Response(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'inline; filename="sample-invoice.pdf"',
      },
    });
  } catch (error) {
    console.error("Test invoice generation failed:", error);

    return NextResponse.json(
      { error: "Could not generate sample invoice." },
      { status: 500 }
    );
  }
}
