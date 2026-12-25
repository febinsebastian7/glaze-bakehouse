
export const GST_RATE = 5;
export const GST_RATES = [0, 5, 12, 18, 28] as const;

export type GstSupplyType = "INTRA_STATE" | "INTER_STATE";

export interface GstBreakdown {
  taxableAmount: number;
  gstRate: number;
  cgstRate: number;
  sgstRate: number;
  igstRate: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalGst: number;
  grandTotal: number;
}

export function calculateGST(
  taxableAmount: number,
  options: { gstRate?: number; supplyType?: GstSupplyType } = {}
): GstBreakdown {
  if (!Number.isFinite(taxableAmount) || taxableAmount < 0) {
    throw new Error("Taxable amount must be a non-negative number.");
  }

  const gstRate = options.gstRate ?? GST_RATE;
  if (!GST_RATES.includes(gstRate as (typeof GST_RATES)[number])) {
    throw new Error("A supported GST rate is required.");
  }

  const supplyType = options.supplyType ?? "INTRA_STATE";
  const cgstRate = supplyType === "INTRA_STATE" ? gstRate / 2 : 0;
  const sgstRate = supplyType === "INTRA_STATE" ? gstRate / 2 : 0;
  const igstRate = supplyType === "INTER_STATE" ? gstRate : 0;

  const cgstAmount = Math.round(
    taxableAmount * cgstRate / 100
  );

  const sgstAmount = Math.round(
    taxableAmount * sgstRate / 100
  );

  const igstAmount = Math.round(
    taxableAmount * igstRate / 100
  );

  const totalGst = cgstAmount + sgstAmount + igstAmount;

  return {
    taxableAmount,
    gstRate,
    cgstRate,
    sgstRate,
    igstRate,
    cgstAmount,
    sgstAmount,
    igstAmount,
    totalGst,
    grandTotal: taxableAmount + totalGst,
  };
}
