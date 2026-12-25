
import "server-only";

import { Resend } from "resend";
import type { OrderRecord } from "@/types/product";
import { generateInvoicePdf } from "@/lib/services/invoicePdf";

const INVOICE_EMAIL_LOGO_URL = "https://glazebakehouse.com/brand/icon-512.png";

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
          <!doctype html>
          <html lang="en">
            <body style="margin: 0; padding: 0; background-color: #FBF1E9; color: #38251C; font-family: Arial, Helvetica, sans-serif;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width: 100%; background-color: #FBF1E9;">
                <tr>
                  <td align="center" style="padding: 32px 16px;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width: 100%; max-width: 600px; background-color: #FFFCF9; border: 1px solid #E8DCD2;">
                      <tr>
                        <td align="center" style="padding: 28px 24px 20px; background-color: #FBF1E9; border-bottom: 1px solid #E8DCD2;">
                          <img src="${INVOICE_EMAIL_LOGO_URL}" width="88" alt="Glaze Bakehouse logo" style="display: block; width: 88px; height: 88px; margin: 0 auto; border: 0; outline: none; text-decoration: none;" />
                        </td>
                      </tr>
                      <tr>
                        <td style="padding: 32px 32px 12px; color: #38251C; font-size: 16px; line-height: 24px;">
                          <h1 style="margin: 0 0 16px; color: #4B3023; font-family: Georgia, 'Times New Roman', serif; font-size: 27px; font-weight: 600; line-height: 34px;">Thank you for choosing Glaze Bakehouse!</h1>
                          <p style="margin: 0 0 16px;">Hi ${escapeHtml(order.customer.fullName)},</p>
                          <p style="margin: 0 0 24px;">Your payment has been confirmed, and your GST invoice is attached to this email.</p>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding: 0 32px;">
                          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width: 100%; background-color: #FBF1E9; border: 1px solid #E8DCD2;">
                            <tr>
                              <td style="padding: 14px 16px 4px; color: #817367; font-size: 12px; line-height: 18px;">INVOICE NUMBER</td>
                              <td align="right" style="padding: 14px 16px 4px; color: #4B3023; font-size: 14px; font-weight: 700; line-height: 18px;">${escapeHtml(order.invoiceNumber)}</td>
                            </tr>
                            <tr>
                              <td style="padding: 4px 16px; color: #817367; font-size: 12px; line-height: 18px;">ORDER NUMBER</td>
                              <td align="right" style="padding: 4px 16px; color: #38251C; font-size: 14px; line-height: 18px;">${escapeHtml(order.orderNumber)}</td>
                            </tr>
                            <tr>
                              <td style="padding: 4px 16px 14px; color: #817367; font-size: 12px; line-height: 18px;">AMOUNT PAID</td>
                              <td align="right" style="padding: 4px 16px 14px; color: #4B3023; font-size: 16px; font-weight: 700; line-height: 20px;">Rs. ${order.total.toFixed(2)}</td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding: 28px 32px 32px; color: #38251C; font-size: 16px; line-height: 24px;">
                          <p style="margin: 0 0 16px;">We appreciate your order. We hope every bite makes your day sweeter!</p>
                          <p style="margin: 0; color: #817367; font-size: 14px; line-height: 21px;">Glaze Bakehouse<br/>Mysuru, Karnataka</p>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </body>
          </html>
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
