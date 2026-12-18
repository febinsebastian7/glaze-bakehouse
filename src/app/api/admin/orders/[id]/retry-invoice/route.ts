import { NextResponse } from "next/server";

import { AuthorizationError, requireAdmin } from "@/lib/auth/session";
import { databaseConfigured } from "@/lib/db/prisma";
import { deliverInvoiceEmail } from "@/lib/services/invoiceDelivery";

type InvoiceRetryRouteContext = { params: Promise<{ id: string }> };

export const runtime = "nodejs";

export async function POST(_request: Request, context: InvoiceRetryRouteContext) {
  try {
    await requireAdmin();

    if (!databaseConfigured) {
      return NextResponse.json(
        { message: "Invoice retry needs the production database." },
        { status: 503 }
      );
    }

    const { id } = await context.params;
    const result = await deliverInvoiceEmail(id, { retryFailed: true });

    if (result.status === "NOT_FOUND") {
      return NextResponse.json({ message: "Order not found." }, { status: 404 });
    }

    if (result.status === "NOT_PAID") {
      return NextResponse.json(
        { message: "Only paid orders can receive an invoice." },
        { status: 409 }
      );
    }

    if (result.status === "SENT") {
      return NextResponse.json({ invoiceEmailStatus: result.status, attempted: result.attempted });
    }

    if (result.status === "FAILED") {
      return NextResponse.json(
        { message: "Resend did not accept the invoice email. Review the protected order record and retry after correcting its configuration." },
        { status: 502 }
      );
    }

    return NextResponse.json(
      { message: "This invoice is already being sent or was not marked failed. It was not resent." },
      { status: 409 }
    );
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }

    console.error("Could not retry customer invoice email.");
    return NextResponse.json(
      { message: "The invoice retry could not be completed." },
      { status: 500 }
    );
  }
}
