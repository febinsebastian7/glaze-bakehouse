import type { NextConfig } from "next";

const cloudinaryCloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
const hasValidCloudinaryCloudName = Boolean(cloudinaryCloudName && /^[A-Za-z0-9_-]+$/.test(cloudinaryCloudName));

const nextConfig: NextConfig = {
  reactCompiler: true,
  // PDFKit resolves its built-in Helvetica fonts from its own package at
  // runtime. Keep it external so Vercel's Node.js function can find them.
  serverExternalPackages: ["firebase-admin", "pdfkit"],
  images: {
    remotePatterns: [
      // Fail closed: without a valid account identifier there is no
      // Cloudinary delivery rule, rather than a wildcard shared-host rule.
      ...(hasValidCloudinaryCloudName ? [{
        protocol: "https" as const,
        hostname: "res.cloudinary.com",
        port: "",
        pathname: `/${cloudinaryCloudName}/image/upload/**`,
        search: "",
      }] : []),
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
      },
    ],
  },
  // A parent folder has an unrelated lockfile; keep Turbopack module resolution in this app.
  turbopack: {
    root: process.cwd(),
  },
};

export default nextConfig;
