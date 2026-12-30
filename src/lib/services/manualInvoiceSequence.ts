import "server-only";

import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/db/prisma";

export const MANUAL_INVOICE_SEQUENCE_ID = "primary";
export const DEFAULT_LAST_SERIAL_NUMBER = 280;
const MAX_SERIAL_NUMBER = 2_147_483_647;

export type ManualInvoiceSequenceState = {
  lastIssuedSerialNumber: number;
  nextSerialNumber: number;
};

export class ManualInvoiceSequenceError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "ManualInvoiceSequenceError";
    this.status = status;
  }
}

export function validateNextSerialNumber(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value) || !Number.isInteger(value)) {
    throw new ManualInvoiceSequenceError("Enter a positive whole number for Next SI Number.");
  }
  if (value < 1) {
    throw new ManualInvoiceSequenceError("Next SI Number must be a positive whole number greater than zero.");
  }
  if (value > MAX_SERIAL_NUMBER) {
    throw new ManualInvoiceSequenceError(`Next SI Number cannot exceed ${MAX_SERIAL_NUMBER}.`);
  }
  return value;
}

export async function getManualInvoiceSequence(): Promise<ManualInvoiceSequenceState> {
  const [sequence, maxInvoice] = await Promise.all([
    prisma.manualInvoiceSequence.findUnique({
      where: { id: MANUAL_INVOICE_SEQUENCE_ID },
      select: { lastNumber: true },
    }),
    prisma.manualInvoice.aggregate({
      _max: { serialNumber: true },
    }),
  ]);

  const sequenceLastNumber = sequence?.lastNumber ?? DEFAULT_LAST_SERIAL_NUMBER;
  const maxExisting = maxInvoice._max.serialNumber ?? 0;
  const lastIssuedSerialNumber = Math.max(sequenceLastNumber, maxExisting);

  return {
    lastIssuedSerialNumber,
    nextSerialNumber: lastIssuedSerialNumber + 1,
  };
}

/**
 * Atomically allocates the next SI number for a manual invoice inside an active
 * PostgreSQL transaction. Concurrent transactions serialize on the primary row
 * lock, and the transaction rolls back the increment if invoice creation fails.
 */
export async function allocateNextManualSerialNumber(
  transaction: Prisma.TransactionClient
): Promise<number> {
  const sequence = await transaction.manualInvoiceSequence.upsert({
    where: { id: MANUAL_INVOICE_SEQUENCE_ID },
    create: {
      id: MANUAL_INVOICE_SEQUENCE_ID,
      lastNumber: DEFAULT_LAST_SERIAL_NUMBER + 1,
    },
    update: {
      lastNumber: { increment: 1 },
    },
    select: {
      lastNumber: true,
    },
  });

  return sequence.lastNumber;
}

export async function setNextManualSerialNumber(
  value: unknown
): Promise<ManualInvoiceSequenceState> {
  const nextSerialNumber = validateNextSerialNumber(value);

  return prisma.$transaction(async (transaction) => {
    // Ensure the sequence row exists safely even if the seed row is absent,
    // without overwriting an existing sequence value under concurrent access.
    await transaction.$executeRaw`
      INSERT INTO "ManualInvoiceSequence" ("id", "lastNumber", "updatedAt")
      VALUES (${MANUAL_INVOICE_SEQUENCE_ID}, ${DEFAULT_LAST_SERIAL_NUMBER}, CURRENT_TIMESTAMP)
      ON CONFLICT ("id") DO NOTHING
    `;

    // Acquire a row-level lock BEFORE reading MAX(serialNumber) so any
    // concurrent invoice creation or sequence adjustment serializes here and
    // our subsequent aggregate sees the latest committed state.
    const [sequenceRow] = await transaction.$queryRaw<{ lastNumber: number }[]>`
      SELECT "lastNumber"
      FROM "ManualInvoiceSequence"
      WHERE "id" = ${MANUAL_INVOICE_SEQUENCE_ID}
      FOR UPDATE
    `;
    const currentLastNumber = sequenceRow?.lastNumber ?? DEFAULT_LAST_SERIAL_NUMBER;

    const maxInvoice = await transaction.manualInvoice.aggregate({
      _max: { serialNumber: true },
    });
    const maxExisting = maxInvoice._max.serialNumber ?? 0;
    const highestCommittedNumber = Math.max(currentLastNumber, maxExisting);

    if (nextSerialNumber <= highestCommittedNumber) {
      const reason =
        maxExisting >= currentLastNumber
          ? `SI number ${maxExisting} has already been issued`
          : `the current sequence is already at ${currentLastNumber}`;
      throw new ManualInvoiceSequenceError(
        `Cannot set Next SI Number to ${nextSerialNumber} because ${reason}. Choose a number greater than ${highestCommittedNumber}.`,
        409
      );
    }

    const lastIssuedSerialNumber = nextSerialNumber - 1;
    await transaction.manualInvoiceSequence.update({
      where: { id: MANUAL_INVOICE_SEQUENCE_ID },
      data: {
        lastNumber: lastIssuedSerialNumber,
      },
      select: {
        lastNumber: true,
      },
    });

    return {
      lastIssuedSerialNumber,
      nextSerialNumber,
    };
  });
}
