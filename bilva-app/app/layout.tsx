import type { Metadata, Viewport } from "next";
import { BilvaProviders } from "@/components/bilva/bilva-providers";
import { categoryLinks, fetchSearchCatalog, fetchLandingContent, sectionPayload } from "@/lib/bilva-landing-content";
import type { BilvaFooterCmsPayload, BilvaNavCmsPayload } from "@/lib/bilva-landing-page-props";
import { BilvaNavCmsProvider } from "@/lib/bilva-nav-context";
import type { BilvaSearchOverlayCms } from "@/lib/bilva-search-overlay-types";
import "../src/styles.css";

export const metadata: Metadata = {
  title: "Sri Bilva Jewels — Divine Elegance, Timeless Beauty",
  description:
    "Precious pieces. Thoughtfully chosen. Certified 24K gold and pure silver crafted for gifting, celebrating, and keeping.",
  applicationName: "Sri Bilva Jewels",
  authors: [{ name: "Sri Bilva Jewels" }],
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.png", type: "image/png", sizes: "32x32" },
      { url: "/favicon-48.png", type: "image/png", sizes: "48x48" },
      { url: "/icon-192.png", type: "image/png", sizes: "192x192" },
      { url: "/icon-512.png", type: "image/png", sizes: "512x512" },
    ],
    shortcut: "/favicon.png",
    apple: "/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0E3D30",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const [globalSections, catalog] = await Promise.all([fetchLandingContent("global"), fetchSearchCatalog()]);
  const categories = categoryLinks(catalog?.categories ?? [], catalog?.items ?? []);
  const nav = sectionPayload<BilvaNavCmsPayload>(globalSections, "nav");
  const footer = sectionPayload<BilvaFooterCmsPayload>(globalSections, "footer");
  const overlay = sectionPayload<BilvaSearchOverlayCms>(globalSections, "search-overlay") ??
    sectionPayload<BilvaSearchOverlayCms>(globalSections, "search_overlay");
  const products = (catalog?.items ?? []).map(({sku,title,href,price,subtitle,imageSrc,imageAlt,purity,metal,weightG,category,tags}) =>
    ({sku,title,href,price,subtitle,imageSrc,imageAlt,purity,metal,weightG,category,tags}));
  const searchOverlay = overlay && { ...overlay, suggestions: undefined, categories: undefined, previewProducts: undefined };
  return (
    <html lang="en">
      <body>
        <BilvaNavCmsProvider value={{nav, footer, products, categories, searchOverlay}}>
          <BilvaProviders>{children}</BilvaProviders>
        </BilvaNavCmsProvider>
      </body>
    </html>
  );
}
