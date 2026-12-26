import { NextResponse } from "next/server";

import { getSessionUser } from "@/lib/auth/session";
import { databaseConfigured, isDatabaseConnectionError } from "@/lib/db/prisma";
import { getCustomerAddress, saveCustomerAddress, type CustomerAddressInput } from "@/lib/repositories/customerAddresses";

function text(value: unknown, label: string, maximum: number, required = true) {
  if (value === undefined || value === null || value === "") {
    if (!required) return "";
    throw new Error(`${label} is required.`);
  }
  if (typeof value !== "string" || !value.trim() || value.trim().length > maximum) throw new Error(`${label} is invalid.`);
  return value.trim();
}

function coordinates(value: unknown, label: string) {
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value !== "number" || !Number.isFinite(value)) throw new Error(`${label} is invalid.`);
  return value;
}

function addressInput(value: unknown): CustomerAddressInput {
  if (!value || typeof value !== "object") throw new Error("Address details are required.");
  const input = value as Record<string, unknown>;
  const whatsapp = text(input.whatsapp, "WhatsApp number", 30);
  const pincode = text(input.pincode, "Pincode", 10);
  if (!/^[+()\-\s\d]{7,30}$/.test(whatsapp)) throw new Error("Please enter a valid WhatsApp number.");
  if (!/^\d{4,10}$/.test(pincode)) throw new Error("Please enter a valid pincode.");
  return {
    fullName: text(input.fullName, "Full name", 120),
    whatsapp,
    address: text(input.address, "Address", 500),
    area: text(input.area, "Area", 120),
    pincode,
    deliveryInstructions: text(input.deliveryInstructions, "Delivery instructions", 1_000, false),
    latitude: coordinates(input.latitude, "Latitude"),
    longitude: coordinates(input.longitude, "Longitude"),
  };
}

async function sessionOrResponse() {
  const session = await getSessionUser();
  if (!session) return null;
  return session;
}

function errorResponse(error: unknown) {
  if (isDatabaseConnectionError(error)) return NextResponse.json({ message: "Saved addresses are temporarily unavailable. Please try again in a moment." }, { status: 503 });
  console.error("Customer address request failed.", error);
  return NextResponse.json({ message: error instanceof Error ? error.message : "Saved address could not be updated." }, { status: 400 });
}

export async function GET() {
  if (!databaseConfigured) return NextResponse.json({ message: "Saved addresses are temporarily unavailable." }, { status: 503 });
  try {
    const session = await sessionOrResponse();
    if (!session) return NextResponse.json({ message: "Authentication is required." }, { status: 401 });
    return NextResponse.json({ address: await getCustomerAddress(session) });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PUT(request: Request) {
  if (!databaseConfigured) return NextResponse.json({ message: "Saved addresses are temporarily unavailable." }, { status: 503 });
  try {
    const session = await sessionOrResponse();
    if (!session) return NextResponse.json({ message: "Authentication is required." }, { status: 401 });
    return NextResponse.json({ address: await saveCustomerAddress(session, addressInput(await request.json())) });
  } catch (error) {
    return errorResponse(error);
  }
}
