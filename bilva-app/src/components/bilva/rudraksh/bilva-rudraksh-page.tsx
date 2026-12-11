"use client";

import { BilvaNavbar } from "@/components/bilva/bilva-navbar";
import { BilvaFooter } from "@/components/bilva/bilva-footer";
import { BilvaMetalDiscoverSection } from "@/components/bilva/gold-collection/bilva-gold-discover-section";
import { BILVA_SITE_SHELL_CLASS } from "@/lib/bilva-site-shell";
import { FIVE_MUKHI_RUDRAKSHA_PATH } from "@/lib/bilva-collection-routes";
import { RUDRAKSH_HERO, RUDRAKSH_PRODUCTS } from "@/data/bilva/rudraksh";
import { BilvaRudrakshHero } from "./bilva-rudraksh-hero";
import { BilvaRudrakshGuideBar } from "./bilva-rudraksh-guide-bar";
import { BilvaRudrakshBrowse } from "./bilva-rudraksh-browse";
import { BilvaRudrakshAssurance } from "./bilva-rudraksh-assurance";
import { BilvaRudrakshCta } from "./bilva-rudraksh-cta";
import styles from "./rudraksh.module.css";
import type { BilvaCatalogPageProps } from "@/lib/bilva-catalog-page-props";
import { mergeHeroChrome, resolveListingProducts } from "@/lib/bilva-list-page-chrome";

const STATIC_RUDRAKSH_DISCOVER_PRODUCTS = RUDRAKSH_PRODUCTS.map((product) => ({
  id: product.id,
  title: product.title,
  subtitle: product.subtitle,
  price: product.price,
  image: product.image,
  alt: product.alt,
  badge: product.badge,
  href: FIVE_MUKHI_RUDRAKSHA_PATH,
}));

export function BilvaRudrakshPage({
  chrome,
  shelf,
  catalog,
  nav,
  footer,
}: BilvaCatalogPageProps = {}) {
  const heroConfig = mergeHeroChrome(RUDRAKSH_HERO, chrome);
  const discoverProducts = resolveListingProducts(
    catalog,
    shelf,
    STATIC_RUDRAKSH_DISCOVER_PRODUCTS,
  );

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