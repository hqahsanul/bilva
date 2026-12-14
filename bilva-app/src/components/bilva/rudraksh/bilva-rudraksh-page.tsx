"use client";

import { BilvaNavbar } from "@/components/bilva/bilva-navbar";
import { BilvaFooter } from "@/components/bilva/bilva-footer";
import { BilvaMetalDiscoverSection } from "@/components/bilva/gold-collection/bilva-gold-discover-section";
import { BILVA_SITE_SHELL_CLASS } from "@/lib/bilva-site-shell";
import { RUDRAKSH_HERO } from "@/data/bilva/rudraksh";
import { BilvaRudrakshHero } from "./bilva-rudraksh-hero";
import { BilvaRudrakshGuideBar } from "./bilva-rudraksh-guide-bar";
import { BilvaRudrakshBrowse } from "./bilva-rudraksh-browse";
import { BilvaRudrakshAssurance } from "./bilva-rudraksh-assurance";
import { BilvaRudrakshCta } from "./bilva-rudraksh-cta";
import styles from "./rudraksh.module.css";
import type { BilvaCatalogPageProps } from "@/lib/bilva-catalog-page-props";
import { mergeHeroChrome, resolveListingProducts } from "@/lib/bilva-list-page-chrome";

export function BilvaRudrakshPage({
  chrome,
  shelf,
  catalog,
  nav,
  footer,
}: BilvaCatalogPageProps = {}) {
  const heroConfig = mergeHeroChrome(RUDRAKSH_HERO, chrome);
  const discoverProducts = resolveListingProducts(catalog);

  return (
    <main className={`bilva-page ${styles['page']}`}>
      <BilvaNavbar data={nav ?? undefined} />
      <div className={BILVA_SITE_SHELL_CLASS}>
        <BilvaRudrakshHero config={heroConfig} />
        <BilvaRudrakshGuideBar />
        <BilvaRudrakshBrowse />
      </div>
      <BilvaMetalDiscoverSection presetKey="rudraksh" products={discoverProducts} />
      <BilvaRudrakshAssurance />
      <BilvaRudrakshCta />
      <BilvaFooter showPreFooterCta={false} data={footer ?? undefined} />
    </main>
  );
}