
import "server-only";

import { prisma } from "@/lib/db/prisma";

function getFinancialYear(date: Date) {
  const year = date.getFullYear();
  const month = date.getMonth();

  const startYear = month >= 3 ? year : year - 1;
  const endYear = startYear + 1;

  return `${startYear}-${String(endYear).slice(-2)}`;
}

export async function issueInvoiceNumber(orderId: string) {
  return prisma.$transaction(async (transaction) => {
    const order = await transaction.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        paymentStatus: true,
        invoiceNumber: true,
      },
    });

    if (!order) {
      throw new Error("Order not found.");
    }

    if (order.paymentStatus !== "PAID") {
      throw new Error("An invoice can only be issued for a paid order.");
    }

    // Reuse an existing invoice number on retries.
    if (order.invoiceNumber) {
      return order.invoiceNumber;
    }

    const now = new Date();
    const financialYear = getFinancialYear(now);

    const sequence = await transaction.invoiceSequence.upsert({
      where: { financialYear },
      create: {
        financialYear,
        lastNumber: 1,
      },
      update: {
        lastNumber: { increment: 1 },
      },
    });

    const invoiceNumber =
      `GB/${financialYear}/${String(sequence.lastNumber).padStart(5, "0")}`;

    await transaction.order.update({
      where: { id: orderId },
      data: {
        invoiceNumber,
        invoiceIssuedAt: now,
      },
    });

    return invoiceNumber;
  });
}
