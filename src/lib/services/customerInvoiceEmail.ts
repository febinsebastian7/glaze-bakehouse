
import "server-only";

import { Resend } from "resend";
import type { OrderRecord } from "@/types/product";
import { generateInvoicePdf } from "@/lib/services/invoicePdf";

export class InvoiceEmailDeliveryUncertainError extends Error {
  constructor(message = "Resend did not confirm whether the invoice email was accepted.") {
    super(message);
    this.name = "InvoiceEmailDeliveryUncertainError";
  }
}

type InvoiceEmailConfiguration = {
  apiKey: string;
  fromEmail: string;
};

/**
 * Read invoice-email configuration at the time an email is sent. Keeping this
 * out of module scope means Vercel supplies the runtime deployment's values,
 * and credentials are never captured while Next builds the application.
 */
export function invoiceEmailConfiguration(): InvoiceEmailConfiguration {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const fromEmail = process.env.INVOICE_FROM_EMAIL?.trim();
  const missing = [
    !apiKey ? "RESEND_API_KEY" : null,
    !fromEmail ? "INVOICE_FROM_EMAIL" : null,
  ].filter((name): name is string => Boolean(name));

  if (missing.length > 0) {
    throw new Error(`Invoice email configuration is missing: ${missing.join(", ")}.`);
  }

  // The missing-variable guard above is intentionally user-friendly. Repeat
  // the narrowing here so the server-only values remain concrete strings.
  if (!apiKey || !fromEmail) {
    throw new Error("Invoice email configuration could not be read.");
  }

  if (!senderAddress(fromEmail)) {
    throw new Error(
      "INVOICE_FROM_EMAIL must contain one valid sender address, for example Glaze Bakehouse <invoices@your-verified-domain>."
    );
  }

  return { apiKey, fromEmail };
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

  const { apiKey, fromEmail } = invoiceEmailConfiguration();
  const pdf = await generateInvoicePdf(order);
  const resend = new Resend(apiKey);

  let result: Awaited<ReturnType<typeof resend.emails.send>>;

  try {
    result = await resend.emails.send(
      {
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
      },
      // This gives Resend an additional duplicate-send guard if a process is
      // interrupted after it submits the request but before it records SENT.
      { idempotencyKey: `glaze-invoice/${order.id}/${order.invoiceNumber}` }
    );
  } catch {
    // A transport failure is ambiguous: Resend may have accepted the email.
    // Callers deliberately leave this order in SENDING instead of retrying it.
    throw new InvoiceEmailDeliveryUncertainError();
  }

  if (result.error) {
    throw new Error(`Resend rejected the invoice email: ${result.error.message}`);
  }

  if (!result.data?.id) {
    throw new InvoiceEmailDeliveryUncertainError();
  }

  return { providerMessageId: result.data.id };
}

function senderAddress(value: string) {
  const match = value.match(/(?:^|<)([^<>\s@]+@[^<>\s@]+)(?:>|$)/);
  return match?.[1] ?? null;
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
