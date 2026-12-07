import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Bilva Admin",
    short_name: "Bilva",
    description: "Secure admin access for Bilva operations.",
    start_url: "/",
    display: "standalone",
    background_color: "#F3F1EB",
    theme_color: "#0B5C2E",
    orientation: "portrait-primary",
    categories: ["business", "productivity"],
    icons: [
      {
        src: "/icons/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/favicon.ico",
        sizes: "32x32",
        type: "image/x-icon",
        purpose: "any",
      },
    ],
  };
}