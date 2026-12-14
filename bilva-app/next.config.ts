import type { NextConfig } from "next";

const minioHost = process.env["NEXT_PUBLIC_MINIO_HOST"]?.trim() || "72.60.200.42";
const minioPort = process.env["NEXT_PUBLIC_MINIO_PORT"]?.trim() || "8900";

/** Standalone is for Docker only; Vercel builds its own output and 404s if misrouted to `.next/standalone`. */
const nextConfig: NextConfig = {
  ...(process.env.VERCEL ? {} : { output: "standalone" as const }),
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "cdn.21st.dev",
      },
      // MinIO / S3 public object URLs (compose + VPS)
      {
        protocol: "http",
        hostname: "localhost",
        port: minioPort,
        pathname: "/**",
      },
      {
        protocol: "http",
        hostname: "127.0.0.1",
        port: minioPort,
        pathname: "/**",
      },
      {
        protocol: "http",
        hostname: minioHost,
        port: minioPort,
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: minioHost,
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "**.bilva.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "**.bilva.com",
        pathname: "/**",
      },
    ],
  },
};

export default nextConfig;
