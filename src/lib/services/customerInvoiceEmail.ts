
import "server-only";

import { Resend } from "resend";
import type { OrderRecord } from "@/types/product";
import { generateInvoicePdf } from "@/lib/services/invoicePdf";

function getResendClient() {
  const apiKey = process.env.RESEND_API_KEY;

  if (!apiKey) {
    throw new Error("RESEND_API_KEY is not configured.");
  }

  return new Resend(apiKey);
}

export async function sendCustomerInvoice(order: OrderRecord) {
  if (order.paymentStatus !== "PAID") {
    throw new Error("Cannot email an invoice for an unpaid order.");
  }

  if (!order.invoiceNumber) {
    throw new Error("Invoice number has not been issued.");
  }

  if (!order.customer.email) {
    throw new Error("Customer email address is missing.");
  }

  const fromEmail = process.env.INVOICE_FROM_EMAIL;

  if (!fromEmail) {
    throw new Error("INVOICE_FROM_EMAIL is not configured.");
  }

  const pdf = await generateInvoicePdf(order);

  const resend = getResendClient();

const { data, error } = await resend.emails.send({
    from: fromEmail,
    to: order.customer.email,
    subject: `Your Glaze Bakehouse Invoice - ${order.invoiceNumber}`,
    html: `
      <div style="font-family: Arial, sans-serif; color: #38251C; max-width: 600px; margin: auto;">
        <h2 style="color: #4B3023;">Thank you for choosing Glaze Bakehouse!</h2>
        <p>Hi ${escapeHtml(order.customer.fullName)},</p>
        <p>Your payment has been confirmed, and your invoice is attached to this email.</p>
        <p><strong>Invoice Number:</strong> ${escapeHtml(order.invoiceNumber)}</p>
        <p><strong>Order Number:</strong> ${escapeHtml(order.orderNumber)}</p>
        <p><strong>Amount Paid:</strong> Rs. ${order.total.toFixed(2)}</p>
        <p>We appreciate your order. We hope every bite makes your day sweeter!</p>
        <p style="color: #817367;">Glaze Bakehouse<br/>Mysuru, Karnataka</p>
      </div>
    `,
    attachments: [
      {
        filename: `${order.invoiceNumber.replaceAll("/", "-")}.pdf`,
        content: pdf.toString("base64"),
      },
    ],
  });

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;",
    };

    return entities[character];
  });
}
