import { NextResponse } from "next/server";

import { AuthorizationError, requireAdmin } from "@/lib/auth/session";
import { databaseConfigured, isDatabaseConnectionError } from "@/lib/db/prisma";
import { createManualInvoice } from "@/lib/services/manualInvoices";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const admin = await requireAdmin();
    if (!databaseConfigured) {
      return NextResponse.json({ message: "Invoice creation needs the production database." }, { status: 503 });
    }

    const invoice = await createManualInvoice(await request.json(), admin.uid);
    return NextResponse.json(invoice, { status: 201 });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    if (isDatabaseConnectionError(error)) {
      console.error("Manual invoice creation could not reach the database.");
      return NextResponse.json({ message: "The invoice could not be saved. Please try again." }, { status: 503 });
    }
    if (error instanceof SyntaxError) {
      return NextResponse.json({ message: "The invoice request must be valid JSON." }, { status: 400 });
    }
    return NextResponse.json(
      { message: error instanceof Error ? error.message : "The invoice could not be created." },
      { status: 400 }
    );
  }
}
