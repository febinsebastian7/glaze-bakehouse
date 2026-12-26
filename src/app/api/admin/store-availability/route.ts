import { NextResponse } from "next/server";

import { AuthorizationError, requireAdmin } from "@/lib/auth/session";
import { databaseConfigured, isDatabaseConnectionError } from "@/lib/db/prisma";
import { getStoreAvailability, setStoreAvailability } from "@/lib/repositories/storeSettings";

function errorResponse(error: unknown) {
  if (error instanceof AuthorizationError) return NextResponse.json({ message: error.message }, { status: error.status });
  if (isDatabaseConnectionError(error)) return NextResponse.json({ message: "The database is temporarily unavailable. Please try again in a moment." }, { status: 503 });
  console.error("Could not update store availability.", error);
  return NextResponse.json({ message: "Store availability could not be updated. Please try again." }, { status: 503 });
}

export async function GET() {
  try {
    await requireAdmin();
    if (!databaseConfigured) return NextResponse.json({ message: "Store availability needs the production database before it can be changed." }, { status: 503 });
    return NextResponse.json(await getStoreAvailability());
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: Request) {
  try {
    await requireAdmin();
    if (!databaseConfigured) return NextResponse.json({ message: "Store availability needs the production database before it can be changed." }, { status: 503 });
    const body = await request.json() as { isOpen?: unknown };
    if (typeof body.isOpen !== "boolean") return NextResponse.json({ message: "A valid store availability value is required." }, { status: 400 });
    return NextResponse.json(await setStoreAvailability(body.isOpen));
  } catch (error) {
    return errorResponse(error);
  }
}
