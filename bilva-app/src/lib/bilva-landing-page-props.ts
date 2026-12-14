import type { BilvaHeroSlide } from "@/data/bilva/hero";
import type { CollectionTile } from "@/data/bilva/collections";
import type { BestSellerProduct } from "@/data/bilva/best-sellers";
import type { SignatureFeaturedPiece, SignatureStackPiece } from "@/data/bilva/signature";
import type { FooterLink } from "@/data/bilva/footer";
import type { NavMenuItem } from "@/data/bilva/navigation";
import type { RichPagePayload } from "@/lib/bilva-landing-chrome-server";

export type BilvaNavCmsPayload = {
  brandLabel?: string;
  brandHref?: string;
  announcement?: string;
  menu?: NavMenuItem[];
  /** Legacy: relabels the built-in menu when `menu` is not set. */
  primaryLinks?: FooterLink[];
};

export type BilvaFooterCmsPayload = {
  preCta?: {
    eyebrow?: string;
    headline?: string;
    subcopy?: string;
    primary?: FooterLink;
    secondary?: FooterLink;
    imageSrc?: string;
    imageAlt?: string;
  };
  shopLinks?: FooterLink[];
  careLinks?: FooterLink[];
  accountLinks?: FooterLink[];
  aboutLinks?: FooterLink[];
  legalLinks?: FooterLink[];
  newsletterPrompt?: string;
};

export type BilvaShellCmsProps = {
  nav?: BilvaNavCmsPayload | null;
  footer?: BilvaFooterCmsPayload | null;
};

export type BilvaRichShellPageProps = BilvaShellCmsProps & {
  rich?: RichPagePayload | null;
};

export type BilvaLandingPageProps = {
  hero?: { slides?: BilvaHeroSlide[] } | null;
  metalRates?: Record<string, string> | null;
  metalSpot?: { gold24k: number | null; silver999: number | null } | null;
  collections?: {
    eyebrow?: string;
    title?: string;
    subtitle?: string;
    viewAllLabel?: string;
    viewAllHref?: string;
    tiles?: CollectionTile[];
  } | null;
  bestSellers?: {
    eyebrow?: string;
    title?: string;
    subtitle?: string;
    viewAllLabel?: string;
    viewAllHref?: string;
    products?: BestSellerProduct[];
  } | null;
  signature?: {
    eyebrow?: string;
    title?: string;
    subtitle?: string;
    viewAllLabel?: string;
    viewAllHref?: string;
    signatureProducts?: {
      featured: SignatureFeaturedPiece;
      stack: SignatureStackPiece[];
    } | null;
  } | null;
  legacy?: {
    eyebrow?: string;
    headline?: string;
    body?: string;
    imageSrc?: string;
    imageAlt?: string;
    caption?: string;
    ctaLabel?: string;
    ctaHref?: string;
    stats?: { label: string; value: string }[];
  } | null;
  smallDenominations?: {
    eyebrow?: string;
    title?: string;
    subtitle?: string;
    /** Gold visual (default metal). Used for desktop backdrop + mobile. */
    imageSrc?: string;
    backdropSrc?: string;
    /** Silver visual when metal toggle is Silver. */
    silverImageSrc?: string;
    silverBackdropSrc?: string;
    ctaLabel?: string;
    ctaHref?: string;
  } | null;
  gifting?: {
    eyebrow?: string;
    title?: string;
    exploreLabel?: string;
    exploreHref?: string;
    occasions?: {
      id: string;
      label: string;
      imageSrc: string;
      imageAlt: string;
      description: string;
      ctaHref: string;
      ctaLabel: string;
    }[];
  } | null;
  howItWorks?: {
    eyebrow?: string;
    title?: string;
    lede?: string;
    imageSrc?: string;
    ctaLabel?: string;
    ctaHref?: string;
    steps?: { id: string; num: string; title: string; description: string }[];
    trustPoints?: { lines: string[] }[];
  } | null;
  confidence?: {
    eyebrow?: string;
    title?: string;
    lede?: string;
    imageSrc?: string;
    imageAlt?: string;
    imageTag?: string;
    details?: { id: string; num: string; title: string; body: string }[];
    reviews?: {
      quote: string;
      who?: string;
      name?: string;
      role?: string;
      imageSrc?: string;
      imageAlt?: string;
    }[];
  } | null;
  nav?: BilvaNavCmsPayload | null;
  footer?: BilvaFooterCmsPayload | null;
};