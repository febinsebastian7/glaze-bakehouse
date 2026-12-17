
export const GST_RATE = 5;

export interface GstBreakdown {
  taxableAmount: number;
  cgstRate: number;
  sgstRate: number;
  cgstAmount: number;
  sgstAmount: number;
  totalGst: number;
  grandTotal: number;
}

export function calculateGST(
  taxableAmount: number
): GstBreakdown {
  const cgstRate = GST_RATE / 2;
  const sgstRate = GST_RATE / 2;

  const cgstAmount = Math.round(
    taxableAmount * cgstRate / 100
  );

  const sgstAmount = Math.round(
    taxableAmount * sgstRate / 100
  );

  const totalGst = cgstAmount + sgstAmount;

  return {
    taxableAmount,
    cgstRate,
    sgstRate,
    cgstAmount,
    sgstAmount,
    totalGst,
    grandTotal: taxableAmount + totalGst,
  };
}
