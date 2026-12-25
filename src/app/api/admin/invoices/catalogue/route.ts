import { NextResponse } from "next/server";

import { AuthorizationError, requireAdmin } from "@/lib/auth/session";
import { databaseConfigured, isDatabaseConnectionError } from "@/lib/db/prisma";
import { listManualInvoiceCatalogue } from "@/lib/services/manualInvoices";

export const runtime = "nodejs";

export async function GET() {
  try {
    await requireAdmin();
    if (!databaseConfigured) {
      return NextResponse.json({ message: "Invoice creation needs the production database." }, { status: 503 });
    }
    return NextResponse.json(await listManualInvoiceCatalogue());
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    if (isDatabaseConnectionError(error)) {
      console.error("Manual invoice catalogue could not reach the database.");
      return NextResponse.json({ message: "The invoice catalogue is temporarily unavailable." }, { status: 503 });
    }
    return NextResponse.json({ message: "The invoice catalogue could not be loaded." }, { status: 500 });
  }
}
