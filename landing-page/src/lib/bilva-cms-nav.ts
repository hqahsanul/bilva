import type {
  NavMenuChipGroup,
  NavMenuColumn,
  NavMenuFeature,
  NavMenuItem,
  NavMenuLink,
} from "@/data/bilva/navigation";
import { NAV_ANNOUNCEMENT, NAV_MENU_DEFAULT } from "@/data/bilva/navigation";
import type { BilvaNavCmsPayload } from "@/lib/bilva-landing-page-props";

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

function toLink(value: unknown): NavMenuLink | null {
  if (!value || typeof value !== "object") return null;
  const { label, href, featured } = value as Record<string, unknown>;
  const l = text(label);
  const h = text(href);
  if (!l || !h) return null;
  return featured === true ? { label: l, href: h, featured: true } : { label: l, href: h };
}

const toLinks = (value: unknown) =>
  Array.isArray(value) ? value.map(toLink).filter((l): l is NavMenuLink => l !== null) : [];

function toChipGroup(value: unknown): NavMenuChipGroup | null {
  if (!value || typeof value !== "object") return null;
  const { label, chips } = value as Record<string, unknown>;
  const list = toLinks(chips);
  return list.length ? { label: text(label), chips: list } : null;
}

function toColumn(value: unknown): NavMenuColumn | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const links = toLinks(raw["links"]);
  const chipGroups = Array.isArray(raw["chipGroups"])
    ? raw["chipGroups"].map(toChipGroup).filter((g): g is NavMenuChipGroup => g !== null)
    : [];
  if (!links.length && !chipGroups.length) return null;
  return { title: text(raw["title"]), links, chipGroups };
}

function toFeature(value: unknown): NavMenuFeature | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const href = text(raw["href"]);
  const imageSrc = text(raw["imageSrc"]);
  if (!href || !imageSrc) return null;
  return {
    href,
    imageSrc,
    imageAlt: text(raw["imageAlt"]),
    eyebrow: text(raw["eyebrow"]),
    headline: text(raw["headline"]),
    cta: text(raw["cta"]) || "Explore",
  };
}

function toMenuItem(value: unknown): NavMenuItem | null {
  const base = toLink(value);
  if (!base) return null;
  const raw = value as Record<string, unknown>;
  const columns = Array.isArray(raw["columns"])
    ? raw["columns"].map(toColumn).filter((c): c is NavMenuColumn => c !== null).slice(0, 3)
    : [];
  return {
    ...base,
    columns,
    feature: toFeature(raw["feature"]),
    bottomLinks: toLinks(raw["bottomLinks"]),
  };
}

/** Legacy CMS payloads only carried `primaryLinks`; apply them as relabels of the built-in menu. */
function relabelDefaultMenu(primaryLinks: { label: string; href: string }[]): NavMenuItem[] {
  return NAV_MENU_DEFAULT.map((item) => {
    const exact = primaryLinks.find((l) => l.href === item.href);
    if (exact) return { ...item, label: exact.label, href: exact.href };
    const loose = primaryLinks.find((l) => {
      const label = l.label.toLowerCase();
      const itemLabel = item.label.toLowerCase();
      return (
        itemLabel.includes(label) ||
        label.includes(itemLabel.split(" ")[0] ?? "") ||
        item.href.startsWith(l.href) ||
        l.href.startsWith(item.href)
      );
    });
    return loose ? { ...item, label: loose.label, href: loose.href } : item;
  });
}

export function resolveNavMenu(payload?: BilvaNavCmsPayload | null): NavMenuItem[] {
  if (Array.isArray(payload?.menu)) {
    const menu = payload.menu.map(toMenuItem).filter((m): m is NavMenuItem => m !== null);
    if (menu.length) return menu;
  }
  const legacy = toLinks(payload?.primaryLinks);
  return legacy.length ? relabelDefaultMenu(legacy) : NAV_MENU_DEFAULT;
}

export function resolveNavAnnouncement(payload?: BilvaNavCmsPayload | null) {
  if (typeof payload?.announcement === "string") return payload.announcement.trim();
  return NAV_ANNOUNCEMENT;
}

export const navItemHasDropdown = (item: NavMenuItem) => Boolean(item.columns?.length || item.feature);
