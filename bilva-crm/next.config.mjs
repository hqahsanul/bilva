/** @type {import('next').NextConfig} */
const nextConfig = {
  // Flat ESLint config here does not include `@next/eslint-plugin-next`; Next's
  // build-time lint otherwise fails with missing `@next/next/*` rule definitions.
  eslint: {
    ignoreDuringBuilds: true,
  },
  images: {
    remotePatterns: [
      { protocol: "http", hostname: "37.27.0.200", port: "8900", pathname: "/**" },
      { protocol: "https", hostname: "media.bilva.me", pathname: "/**" },
    ],
  },
};

export default nextConfig;
