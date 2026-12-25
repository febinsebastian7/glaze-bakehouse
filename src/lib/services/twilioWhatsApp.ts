import "server-only";

import twilio from "twilio";

import type { OrderRecord } from "@/types/product";

const TWILIO_REQUEST_TIMEOUT_MS = 8_000;
const e164Pattern = /^\+[1-9]\d{7,14}$/;

type TwilioWhatsAppEnvironmentVariable =
  | "TWILIO_ACCOUNT_SID"
  | "TWILIO_AUTH_TOKEN"
  | "TWILIO_WHATSAPP_FROM"
  | "TWILIO_WHATSAPP_TO";

type TwilioWhatsAppConfiguration = {
  accountSid: string;
  authToken: string;
  from: string;
  to: string;
};

export type TwilioWhatsAppConfigurationStatus =
  | { configured: true }
  | { configured: false; missing: TwilioWhatsAppEnvironmentVariable[] };

type TwilioProviderError = {
  status?: unknown;
  code?: unknown;
};

export class TwilioWhatsAppConfigurationError extends Error {
  readonly name = "TwilioWhatsAppConfigurationError";

  constructor(readonly issue: "missing" | "invalid", readonly variables: readonly TwilioWhatsAppEnvironmentVariable[]) {
    super(
      issue === "missing"
        ? `Twilio WhatsApp is missing: ${variables.join(", ")}.`
        : `Twilio WhatsApp has invalid values for: ${variables.join(", ")}.`
    );
  }
}

export class TwilioWhatsAppDeliveryError extends Error {
  readonly name = "TwilioWhatsAppDeliveryError";

  constructor(
    readonly status?: number,
    readonly code?: number
  ) {
    super("Twilio WhatsApp did not accept the owner notification.");
  }
}

function environmentValue(name: TwilioWhatsAppEnvironmentVariable) {
  return process.env[name]?.trim() ?? "";
}

export function twilioWhatsAppConfigurationStatus(): TwilioWhatsAppConfigurationStatus {
  const required: TwilioWhatsAppEnvironmentVariable[] = [
    "TWILIO_ACCOUNT_SID",
    "TWILIO_AUTH_TOKEN",
    "TWILIO_WHATSAPP_FROM",
    "TWILIO_WHATSAPP_TO",
  ];
  const missing = required.filter((name) => !environmentValue(name));

  return missing.length ? { configured: false, missing } : { configured: true };
}

function whatsappAddress(value: string, variable: TwilioWhatsAppEnvironmentVariable) {
  const e164 = value.replace(/^whatsapp:/i, "");
  if (!e164Pattern.test(e164)) throw new TwilioWhatsAppConfigurationError("invalid", [variable]);
  return `whatsapp:${e164}`;
}

function twilioWhatsAppConfiguration(): TwilioWhatsAppConfiguration {
  const status = twilioWhatsAppConfigurationStatus();
  if (!status.configured) throw new TwilioWhatsAppConfigurationError("missing", status.missing);

  return {
    accountSid: environmentValue("TWILIO_ACCOUNT_SID"),
    authToken: environmentValue("TWILIO_AUTH_TOKEN"),
    from: whatsappAddress(environmentValue("TWILIO_WHATSAPP_FROM"), "TWILIO_WHATSAPP_FROM"),
    to: whatsappAddress(environmentValue("TWILIO_WHATSAPP_TO"), "TWILIO_WHATSAPP_TO"),
  };
}

function money(amount: number) {
  return `₹${amount.toLocaleString("en-IN")}`;
}

function deliveryAddress(order: OrderRecord) {
  if (order.delivery.fulfilment === "PICKUP") return "Pickup from Glaze Bakehouse";

  return [order.delivery.address, order.delivery.area, order.delivery.pincode]
    .filter(Boolean)
    .join(", ") || "To be confirmed";
}

function confirmedOrderMessage(order: OrderRecord) {
  const products = order.items
    .map((item) => `${item.productName} × ${item.quantity}`)
    .join("\n");

  return [
    "New paid Glaze Bakehouse order",
    "",
    `Order: ${order.orderNumber}`,
    `Customer: ${order.customer.fullName}`,
    `Customer WhatsApp: ${order.customer.whatsapp}`,
    `Fulfilment: ${order.delivery.fulfilment === "PICKUP" ? "Pickup" : "Delivery"}`,
    `Delivery: ${deliveryAddress(order)}`,
    `Date and time: ${order.delivery.deliveryDate || "To be confirmed"} ${order.delivery.deliveryTime || ""}`.trim(),
    "",
    "Items:",
    products || "No items recorded",
    "",
    `Amount paid: ${money(order.total)}`,
    `Order note: ${order.specialNotes?.trim() || "None"}`,
  ].join("\n");
}

function providerErrorNumber(value: unknown) {
  return typeof value === "number" && Number.isInteger(value) ? value : undefined;
}

function providerErrorDetails(error: unknown) {
  if (!error || typeof error !== "object") return {};
  const providerError = error as TwilioProviderError;

  return {
    status: providerErrorNumber(providerError.status),
    code: providerErrorNumber(providerError.code),
  };
}

export function twilioWhatsAppFailureDetails(error: unknown) {
  if (error instanceof TwilioWhatsAppConfigurationError) {
    return { category: "configuration", issue: error.issue, variables: error.variables };
  }

  if (error instanceof TwilioWhatsAppDeliveryError) {
    return { category: "provider", status: error.status, code: error.code };
  }

  return { category: "unexpected" };
}

/** Sends an owner-only alert. Call this only after an order has transitioned to PAID. */
export async function sendTwilioWhatsAppConfirmedOrder(order: OrderRecord) {
  const configuration = twilioWhatsAppConfiguration();

  try {
    await twilio(configuration.accountSid, configuration.authToken, {
      timeout: TWILIO_REQUEST_TIMEOUT_MS,
    }).messages.create({
      from: configuration.from,
      to: configuration.to,
      body: confirmedOrderMessage(order),
    });
  } catch (error) {
    const providerError = providerErrorDetails(error);
    throw new TwilioWhatsAppDeliveryError(
      providerError.status,
      providerError.code
    );
  }
}
