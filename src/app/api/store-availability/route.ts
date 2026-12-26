import { NextResponse } from "next/server";

import { databaseConfigured, isDatabaseConnectionError } from "@/lib/db/prisma";
import { getStoreAvailability } from "@/lib/repositories/storeSettings";

export async function GET() {
  if (!databaseConfigured) return NextResponse.json({ isOpen: true });
  try {
    return NextResponse.json(await getStoreAvailability());
  } catch (error) {
    if (isDatabaseConnectionError(error)) return NextResponse.json({ message: "Store availability is temporarily unavailable." }, { status: 503 });
    console.error("Could not read store availability.", error);
    return NextResponse.json({ message: "Store availability is temporarily unavailable." }, { status: 503 });
  }
}
