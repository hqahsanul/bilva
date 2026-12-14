"use client";

import { BilvaNavbar } from "@/components/bilva/bilva-navbar";
import { BilvaFooter } from "@/components/bilva/bilva-footer";
import { BilvaMetalDiscoverSection } from "@/components/bilva/gold-collection/bilva-gold-discover-section";
import { BILVA_SITE_SHELL_CLASS } from "@/lib/bilva-site-shell";
import { GEMSTONES_HERO } from "@/data/bilva/gemstones";
import { BilvaGemstonesHero } from "./bilva-gemstones-hero";
import { BilvaGemstonesGuideBar } from "./bilva-gemstones-guide-bar";
import { BilvaGemstonesBrowse } from "./bilva-gemstones-browse";
import { BilvaGemstonesAssurance } from "./bilva-gemstones-assurance";
import { BilvaGemstonesCta } from "./bilva-gemstones-cta";
import styles from "./gemstones.module.css";
import type { BilvaCatalogPageProps } from "@/lib/bilva-catalog-page-props";
import { mergeHeroChrome, resolveListingProducts } from "@/lib/bilva-list-page-chrome";

export function BilvaGemstonesPage({
  chrome,
  shelf,
  catalog,
  nav,
  footer,
}: BilvaCatalogPageProps = {}) {
  const heroConfig = mergeHeroChrome(GEMSTONES_HERO, chrome);
  const discoverProducts = resolveListingProducts(catalog);

  return (
    <main className={`bilva-page ${styles["page"]}`}>
      <BilvaNavbar data={nav ?? undefined} />
      <div className={BILVA_SITE_SHELL_CLASS}>
        <BilvaGemstonesHero config={heroConfig} />
        <BilvaGemstonesGuideBar />
        <BilvaGemstonesBrowse />
      </div>
      <BilvaMetalDiscoverSection presetKey="gemstones" products={discoverProducts} />
      <BilvaGemstonesAssurance />
      <BilvaGemstonesCta />
      <BilvaFooter showPreFooterCta={false} data={footer ?? undefined} />
    </main>
  );
}
