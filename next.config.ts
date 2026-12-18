import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactCompiler: true,
  // PDFKit resolves its built-in Helvetica fonts from its own package at
  // runtime. Keep it external so Vercel's Node.js function can find them.
  serverExternalPackages: ["firebase-admin", "pdfkit"],
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
      },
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
