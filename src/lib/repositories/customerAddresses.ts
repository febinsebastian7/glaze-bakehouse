import "server-only";

import { Prisma, type User } from "@prisma/client";

import { prisma } from "@/lib/db/prisma";
import { syncFirebaseUser } from "@/lib/repositories/users";

export type CustomerAddressInput = {
  fullName: string;
  whatsapp: string;
  address: string;
  area: string;
  pincode: string;
  deliveryInstructions?: string;
  latitude?: number;
  longitude?: number;
};

export type SavedCustomerAddress = CustomerAddressInput & { id: string; updatedAt: string };

type SessionIdentity = { uid: string; email: string | null; name: string | null; picture: string | null };

function mapAddress(address: { id: string; recipientName: string | null; phone: string | null; addressLine: string; area: string; pincode: string; deliveryInstructions: string | null; latitude: number | null; longitude: number | null; updatedAt: Date }): SavedCustomerAddress {
  return {
    id: address.id,
    fullName: address.recipientName ?? "",
    whatsapp: address.phone ?? "",
    address: address.addressLine,
    area: address.area,
    pincode: address.pincode,
    deliveryInstructions: address.deliveryInstructions ?? "",
    ...(address.latitude !== null ? { latitude: address.latitude } : {}),
    ...(address.longitude !== null ? { longitude: address.longitude } : {}),
    updatedAt: address.updatedAt.toISOString(),
  };
}

async function userForSession(session: SessionIdentity): Promise<User> {
  const existing = await prisma.user.findUnique({ where: { firebaseUid: session.uid } });
  if (existing) return existing;
  return syncFirebaseUser({ uid: session.uid, email: session.email, name: session.name, imageUrl: session.picture });
}

export async function getCustomerAddress(session: SessionIdentity) {
  const user = await userForSession(session);
  const address = await prisma.address.findFirst({
    where: { userId: user.id },
    orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
  });
  return address ? mapAddress(address) : null;
}

async function saveDefaultAddress(userId: string, address: CustomerAddressInput) {
  return prisma.$transaction(async (transaction) => {
    const existing = await transaction.address.findFirst({
      where: { userId },
      orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
      select: { id: true },
    });
    const values = {
      recipientName: address.fullName,
      phone: address.whatsapp,
      addressLine: address.address,
      area: address.area,
      pincode: address.pincode,
      deliveryInstructions: address.deliveryInstructions || null,
      latitude: address.latitude ?? null,
      longitude: address.longitude ?? null,
      isDefault: true,
    };

    if (existing) {
      await transaction.address.updateMany({ where: { userId, id: { not: existing.id }, isDefault: true }, data: { isDefault: false } });
      return transaction.address.update({ where: { id: existing.id }, data: values });
    }

    return transaction.address.create({ data: { userId, ...values } });
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}

export async function saveCustomerAddress(session: SessionIdentity, address: CustomerAddressInput) {
  const user = await userForSession(session);
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      return mapAddress(await saveDefaultAddress(user.id, address));
    } catch (error) {
      if (attempt === 0 && error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") continue;
      throw error;
    }
  }
  throw new Error("The saved address could not be updated. Please try again.");
}
