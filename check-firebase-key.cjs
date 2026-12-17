
const { loadEnvConfig } = require("@next/env");
const { JWT } = require("google-auth-library");

loadEnvConfig(process.cwd());

async function test() {
  const email = process.env.FIREBASE_CLIENT_EMAIL;
  const rawKey = process.env.FIREBASE_PRIVATE_KEY;

  if (!email || !rawKey) {
    throw new Error("Firebase service-account variables are missing");
  }

  const key = rawKey
    .trim()
    .replace(/\\n/g, "\n")
    .replace(/^["']|["']$/g, "");

  const client = new JWT({
    email,
    key,
    scopes: ["https://www.googleapis.com/auth/cloud-platform"],
  });

  try {
    const result = await client.authorize();
    console.log("SUCCESS: Google OAuth token received.");
    console.log("Token type:", result.token_type);
    console.log("Expires in:", result.expiry_date);
  } catch (error) {
    console.error("OAUTH FAILED:", error.message);
    console.error("Error code:", error.code || "Not provided");
  }
}

test();
