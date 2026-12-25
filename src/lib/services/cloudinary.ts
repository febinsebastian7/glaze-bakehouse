import "server-only";

import { createHash } from "node:crypto";

export type CloudinaryCollection = "cakes" | "desserts" | "fresh-today" | "reviews" | "founder" | "custom-cakes";
const collections = new Set<CloudinaryCollection>(["cakes", "desserts", "fresh-today", "reviews", "founder", "custom-cakes"]);
const supportedImageTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);
const uploadTimeoutMs = 20_000;

type CloudinaryUpload = { secure_url?: unknown; public_id?: unknown };
type CloudinaryErrorResponse = { error?: { code?: unknown } };

export class CloudinaryConfigurationError extends Error {
  constructor() {
    super("Cloudinary image uploads are not configured.");
    this.name = "CloudinaryConfigurationError";
  }
}

export class CloudinaryRequestError extends Error {
  constructor(
    public readonly operation: "upload" | "delete",
    public readonly status?: number,
  ) {
    super(operation === "upload" ? "Cloudinary could not upload this image." : "Cloudinary could not remove this image.");
    this.name = "CloudinaryRequestError";
  }
}

function configurationValue(name: "CLOUDINARY_CLOUD_NAME" | "CLOUDINARY_API_KEY" | "CLOUDINARY_API_SECRET") {
  return process.env[name]?.trim() ?? "";
}

function getConfiguration() {
  const cloudName = configurationValue("CLOUDINARY_CLOUD_NAME");
  const apiKey = configurationValue("CLOUDINARY_API_KEY");
  const apiSecret = configurationValue("CLOUDINARY_API_SECRET");
  if (!cloudName || !apiKey || !apiSecret || !/^[A-Za-z0-9_-]+$/.test(cloudName)) throw new CloudinaryConfigurationError();
  return { cloudName, apiKey, apiSecret };
}

function signature(parameters: Record<string, string>, apiSecret: string) {
  const value = Object.entries(parameters).sort(([left], [right]) => left.localeCompare(right)).map(([key, item]) => `${key}=${item}`).join("&");
  return createHash("sha1").update(`${value}${apiSecret}`).digest("hex");
}

export function cloudinaryConfiguration() {
  try {
    getConfiguration();
    return { configured: true };
  } catch {
    return { configured: false };
  }
}

export function isSupportedCloudinaryImageType(type: string) {
  return supportedImageTypes.has(type);
}

export function isManagedCloudinaryPublicId(value: string) {
  return /^glaze-bakehouse\/(cakes|desserts|fresh-today|reviews|founder|custom-cakes)\/[A-Za-z0-9][A-Za-z0-9_.-]*(\/[A-Za-z0-9][A-Za-z0-9_.-]*)*$/.test(value);
}

function isCloudinaryDeliveryUrl(value: unknown, cloudName: string): value is string {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === "res.cloudinary.com" && url.port === "" && url.search === "" && url.hash === "" && url.pathname.startsWith(`/${cloudName}/image/upload/`);
  } catch {
    return false;
  }
}

async function sendCloudinaryRequest(operation: "upload" | "delete", cloudName: string, form: FormData) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), uploadTimeoutMs);

  try {
    const response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/${operation === "upload" ? "upload" : "destroy"}`, {
      method: "POST",
      body: form,
      signal: controller.signal,
    });
    const body = await response.json().catch(() => null) as CloudinaryErrorResponse | CloudinaryUpload | null;

    if (!response.ok) {
      const providerCode = body && "error" in body && typeof body.error?.code === "number" ? body.error.code : undefined;
      console.error("Cloudinary image request failed.", { operation, status: response.status, providerCode });
      throw new CloudinaryRequestError(operation, response.status);
    }
    return body;
  } catch (error) {
    if (error instanceof CloudinaryRequestError) throw error;
    console.error("Cloudinary image request could not be completed.", { operation, timedOut: controller.signal.aborted });
    throw new CloudinaryRequestError(operation);
  } finally {
    clearTimeout(timeout);
  }
}

export async function uploadCloudinaryImage(file: File, collection: CloudinaryCollection) {
  if (!collections.has(collection)) throw new Error("A supported image collection is required.");
  if (!isSupportedCloudinaryImageType(file.type)) throw new Error("Please select a JPG, PNG, WebP or AVIF image.");
  if (file.size > 8 * 1024 * 1024) throw new Error("Images must be smaller than 8 MB.");

  const { cloudName, apiKey, apiSecret } = getConfiguration();
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const folder = `glaze-bakehouse/${collection}`;
  const form = new FormData();
  form.set("file", file);
  form.set("api_key", apiKey);
  form.set("timestamp", timestamp);
  form.set("folder", folder);
  form.set("signature", signature({ folder, timestamp }, apiSecret));
  const result = await sendCloudinaryRequest("upload", cloudName, form) as CloudinaryUpload | null;
  const url = result?.secure_url;
  const publicId = result?.public_id;
  if (!isCloudinaryDeliveryUrl(url, cloudName) || typeof publicId !== "string" || !isManagedCloudinaryPublicId(publicId)) {
    console.error("Cloudinary returned an invalid upload response.", { operation: "upload" });
    throw new CloudinaryRequestError("upload");
  }
  return { url, publicId };
}

export async function deleteCloudinaryImage(publicId: string) {
  if (!isManagedCloudinaryPublicId(publicId)) throw new Error("Only managed Glaze Bakehouse Cloudinary images can be removed.");

  const { cloudName, apiKey, apiSecret } = getConfiguration();
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const form = new FormData();
  form.set("public_id", publicId);
  form.set("api_key", apiKey);
  form.set("timestamp", timestamp);
  form.set("signature", signature({ public_id: publicId, timestamp }, apiSecret));
  await sendCloudinaryRequest("delete", cloudName, form);
}
