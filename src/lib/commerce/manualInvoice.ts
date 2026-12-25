import { GST_RATES, calculateGST, type GstSupplyType } from "@/lib/commerce/gst";

export type ManualInvoiceTaxItem = {
  productId?: string;
  description: string;
  quantity: number;
  unitPrice: number;
  hsnCode: string;
  gstRate: number;
};

export type CalculatedManualInvoiceItem = ManualInvoiceTaxItem & {
  lineSubtotal: number;
  discountAmount: number;
  taxableAmount: number;
  cgst: number;
  sgst: number;
  igst: number;
  totalGst: number;
  lineTotal: number;
};

export type ManualInvoiceTotals = {
  items: CalculatedManualInvoiceItem[];
  subtotal: number;
  discount: number;
  taxableAmount: number;
  deliveryCharge: number;
  deliveryGstRate: number;
  deliveryCgst: number;
  deliverySgst: number;
  deliveryIgst: number;
  cgst: number;
  sgst: number;
  igst: number;
  totalGst: number;
  grandTotal: number;
};

type ManualInvoiceCalculationInput = {
  items: ManualInvoiceTaxItem[];
  discount: number;
  deliveryCharge: number;
  deliveryGstRate: number;
  supplyType: GstSupplyType;
};

function wholeCurrency(value: number, label: string) {
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(`${label} must be a non-negative whole rupee amount.`);
  }
  return value;
}

function supportedRate(value: number, label: string) {
  if (!GST_RATES.includes(value as (typeof GST_RATES)[number])) {
    throw new Error(`${label} must use a supported GST rate.`);
  }
  return value;
}

/**
 * Calculates each item independently so its HSN, rate, discount allocation,
 * and tax remain immutable invoice snapshots. The final line receives any
 * rounding remainder, guaranteeing allocated discounts equal the entered total.
 */
export function calculateManualInvoiceTotals(input: ManualInvoiceCalculationInput): ManualInvoiceTotals {
  if (!input.items.length) throw new Error("At least one invoice item is required.");

  const subtotal = input.items.reduce((sum, item) => {
    if (!Number.isInteger(item.quantity) || item.quantity < 1) {
      throw new Error("Each item quantity must be at least one.");
    }
    supportedRate(item.gstRate, "Each item");
    return sum + wholeCurrency(item.unitPrice, "Each unit price") * item.quantity;
  }, 0);

  const discount = wholeCurrency(input.discount, "Discount");
  const deliveryCharge = wholeCurrency(input.deliveryCharge, "Delivery charge");
  const deliveryGstRate = supportedRate(input.deliveryGstRate, "Delivery charge");
  if (discount > subtotal) throw new Error("Discount cannot exceed the item subtotal.");

  let remainingDiscount = discount;
  const items = input.items.map((item, index) => {
    const lineSubtotal = item.unitPrice * item.quantity;
    const discountAmount = index === input.items.length - 1
      ? remainingDiscount
      : Math.floor((discount * lineSubtotal) / subtotal);
    remainingDiscount -= discountAmount;
    const taxableAmount = lineSubtotal - discountAmount;
    const tax = calculateGST(taxableAmount, {
      gstRate: item.gstRate,
      supplyType: input.supplyType,
    });

    return {
      ...item,
      lineSubtotal,
      discountAmount,
      taxableAmount,
      cgst: tax.cgstAmount,
      sgst: tax.sgstAmount,
      igst: tax.igstAmount,
      totalGst: tax.totalGst,
      lineTotal: tax.grandTotal,
    };
  });

  const deliveryTax = calculateGST(deliveryCharge, {
    gstRate: deliveryGstRate,
    supplyType: input.supplyType,
  });
  const taxableAmount = items.reduce((sum, item) => sum + item.taxableAmount, 0);
  const cgst = items.reduce((sum, item) => sum + item.cgst, deliveryTax.cgstAmount);
  const sgst = items.reduce((sum, item) => sum + item.sgst, deliveryTax.sgstAmount);
  const igst = items.reduce((sum, item) => sum + item.igst, deliveryTax.igstAmount);
  const totalGst = cgst + sgst + igst;

  return {
    items,
    subtotal,
    discount,
    taxableAmount,
    deliveryCharge,
    deliveryGstRate,
    deliveryCgst: deliveryTax.cgstAmount,
    deliverySgst: deliveryTax.sgstAmount,
    deliveryIgst: deliveryTax.igstAmount,
    cgst,
    sgst,
    igst,
    totalGst,
    grandTotal: taxableAmount + deliveryCharge + totalGst,
  };
}
