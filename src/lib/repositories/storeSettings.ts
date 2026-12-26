import "server-only";

import { prisma } from "@/lib/db/prisma";

const storeSettingsId = "primary";

export class StoreClosedError extends Error {
  constructor() {
    super("Currently Not Accepting Orders");
    this.name = "StoreClosedError";
  }
}

export async function getStoreAvailability() {
  const settings = await prisma.storeSettings.upsert({
    where: { id: storeSettingsId },
    create: { id: storeSettingsId, isOpen: true },
    update: {},
    select: { isOpen: true, updatedAt: true },
  });
  return { isOpen: settings.isOpen, updatedAt: settings.updatedAt.toISOString() };
}

export async function setStoreAvailability(isOpen: boolean) {
  const settings = await prisma.storeSettings.upsert({
    where: { id: storeSettingsId },
    create: { id: storeSettingsId, isOpen },
    update: { isOpen },
    select: { isOpen: true, updatedAt: true },
  });
  return { isOpen: settings.isOpen, updatedAt: settings.updatedAt.toISOString() };
}

export async function requireStoreOpen() {
  if (!(await getStoreAvailability()).isOpen) throw new StoreClosedError();
}
