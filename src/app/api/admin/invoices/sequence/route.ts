import { NextResponse } from "next/server";

import { AuthorizationError, requireAdmin } from "@/lib/auth/session";
import { databaseConfigured, isDatabaseConnectionError } from "@/lib/db/prisma";
import {
  getManualInvoiceSequence,
  ManualInvoiceSequenceError,
  setNextManualSerialNumber,
} from "@/lib/services/manualInvoiceSequence";

export const runtime = "nodejs";

export async function GET() {
  try {
    await requireAdmin();
    if (!databaseConfigured) {
      return NextResponse.json(
        { message: "Invoice sequence management needs the production database." },
        { status: 503 }
      );
    }

    const sequence = await getManualInvoiceSequence();
    return NextResponse.json(sequence);
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    if (isDatabaseConnectionError(error)) {
      console.error("Manual invoice sequence read could not reach the database.");
      return NextResponse.json(
        { message: "The invoice serial number sequence is temporarily unavailable." },
        { status: 503 }
      );
    }
    return NextResponse.json(
      { message: "The invoice serial number sequence could not be loaded." },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    await requireAdmin();
    if (!databaseConfigured) {
      return NextResponse.json(
        { message: "Invoice sequence management needs the production database." },
        { status: 503 }
      );
    }

    const body = (await request.json()) as { nextSerialNumber?: unknown };
    const sequence = await setNextManualSerialNumber(body?.nextSerialNumber);
    return NextResponse.json(sequence);
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    if (error instanceof ManualInvoiceSequenceError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    if (isDatabaseConnectionError(error)) {
      console.error("Manual invoice sequence update could not reach the database.");
      return NextResponse.json(
        { message: "The invoice serial number sequence could not be updated. Please try again." },
        { status: 503 }
      );
    }
    if (error instanceof SyntaxError) {
      return NextResponse.json({ message: "The request must be valid JSON." }, { status: 400 });
    }
    return NextResponse.json(
      { message: error instanceof Error ? error.message : "The invoice serial number sequence could not be updated." },
      { status: 400 }
    );
  }
}
