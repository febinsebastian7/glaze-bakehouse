import "server-only";

import { InvoiceEmailStatus, PaymentStatus } from "@prisma/client";

import { prisma } from "@/lib/db/prisma";
import { getOrderById } from "@/lib/repositories/orders";
import {
  InvoiceEmailDeliveryUncertainError,
  sendCustomerInvoice,
} from "@/lib/services/customerInvoiceEmail";
import { issueInvoiceNumber } from "@/lib/services/invoiceNumber";

export type InvoiceEmailDeliveryResult = {
  status: InvoiceEmailStatus | "NOT_FOUND" | "NOT_PAID";
  attempted: boolean;
};

/**
 * Sends one invoice after an atomic database claim. Both the Razorpay callback
 * and its webhook call this function, so they cannot create duplicate invoices
 * or duplicate email attempts. Failed emails require an explicit admin retry.
 */
export async function deliverInvoiceEmail(
  orderId: string,
  options: { retryFailed?: boolean } = {}
): Promise<InvoiceEmailDeliveryResult> {
  const claimableStatuses = options.retryFailed
    ? [InvoiceEmailStatus.FAILED]
    : [InvoiceEmailStatus.NOT_SENT];
  const attemptedAt = new Date();

  const claim = await prisma.order.updateMany({
    where: {
      id: orderId,
      paymentStatus: PaymentStatus.PAID,
      invoiceEmailStatus: { in: claimableStatuses },
    },
    data: {
      invoiceEmailStatus: InvoiceEmailStatus.SENDING,
      invoiceEmailAttemptedAt: attemptedAt,
      invoiceEmailError: null,
    },
  });

  if (claim.count !== 1) {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: { paymentStatus: true, invoiceEmailStatus: true },
    });

    if (!order) return { status: "NOT_FOUND", attempted: false };
    if (order.paymentStatus !== PaymentStatus.PAID) {
      return { status: "NOT_PAID", attempted: false };
    }

    return { status: order.invoiceEmailStatus, attempted: false };
  }

  let acceptedByResend = false;

  try {
    await issueInvoiceNumber(orderId);
    const order = await getOrderById(orderId);

    if (!order) {
      throw new Error("Order not found while preparing its invoice.");
    }

    const delivery = await sendCustomerInvoice(order);
    acceptedByResend = true;

    await prisma.order.update({
      where: { id: orderId },
      data: {
        invoiceEmailStatus: InvoiceEmailStatus.SENT,
        invoiceEmailSentAt: new Date(),
        invoiceEmailProviderId: delivery.providerMessageId,
        invoiceEmailError: null,
      },
    });

    return { status: InvoiceEmailStatus.SENT, attempted: true };
  } catch (error) {
    const errorMessage = safeInvoiceErrorMessage(error);

    if (acceptedByResend || error instanceof InvoiceEmailDeliveryUncertainError) {
      // Never turn an uncertain delivery into FAILED: a resend could duplicate
      // an invoice that Resend accepted just before the process was interrupted.
      await prisma.order.updateMany({
        where: { id: orderId, invoiceEmailStatus: InvoiceEmailStatus.SENDING },
        data: { invoiceEmailError: errorMessage },
      });
      console.error("Customer invoice email outcome is uncertain:", errorMessage);
      return { status: InvoiceEmailStatus.SENDING, attempted: true };
    }

    await prisma.order.updateMany({
      where: { id: orderId, invoiceEmailStatus: InvoiceEmailStatus.SENDING },
      data: {
        invoiceEmailStatus: InvoiceEmailStatus.FAILED,
        invoiceEmailError: errorMessage,
      },
    });
    console.error("Customer invoice email failed:", errorMessage);
    return { status: InvoiceEmailStatus.FAILED, attempted: true };
  }
}

function safeInvoiceErrorMessage(error: unknown) {
  const message = error instanceof Error ? error.message : "Unknown invoice email error.";
  // Do not retain a Resend key if an upstream library includes it in an error.
  return message.replace(/re_[A-Za-z0-9_-]+/g, "[redacted]").slice(0, 1000);
}
