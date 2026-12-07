import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const backend = path.resolve(root, "../bilwa-backend");

function opts(labels) {
  return labels.map((label, i) => ({
    optionId: label
      .toLowerCase()
      .replace(/₹/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, ""),
    label,
    sortOrder: i,
  }));
}

const SKUS = {
  gold: ["BLW-GC-005", "BLW-GB-010"],
  silver: ["BLW-SB-100"],
  rud: ["BLW-RD-005"],
  gem: ["BLW-RB-032"],
  gift: ["BLW-GFT-001", "BLW-GC-005"],
  mix: ["BLW-GC-005", "BLW-SB-100", "BLW-RD-005", "BLW-GB-010", "BLW-GFT-001"],
};

// ── Filters ──────────────────────────────────────────────────────────────
const filterSrc = fs.readFileSync(
  path.join(backend, "src/lib/crm/catalog-filter-defaults.ts"),
  "utf8",
);
const fStart = filterSrc.indexOf("export const CATALOG_FILTER_DEFAULTS");
const fArrStart = filterSrc.indexOf("[", fStart);
const fArrEnd = filterSrc.indexOf("];", fArrStart);
const filterBody = filterSrc.slice(fArrStart, fArrEnd + 1);
const filterDefaults = new Function("opts", `return ${filterBody}`)(opts);

const filterGroups = filterDefaults.map((g) => ({
  id: `fg_${g.surface.replace(/-/g, "_")}_${g.key}`,
  surface: g.surface,
  key: g.key,
  label: g.label,
  type: g.type || "multi",
  ...(g.note ? { note: g.note } : {}),
  sortOrder: g.sortOrder,
  enabled: true,
  options: g.options.map((o) => ({
    id: o.optionId,
    label: o.label,
    sortOrder: o.sortOrder + 1,
    enabled: true,
  })),
}));

fs.writeFileSync(
  path.join(root, "src/lib/crm-demo-catalog-filters.ts"),
  `import type { CatalogFilterGroup } from "@/lib/crm-api";

/** Static catalog filters for CRM demo mode (mirrors backend seed). */
export const DEMO_CATALOG_FILTERS: CatalogFilterGroup[] = ${JSON.stringify(filterGroups, null, 2)};
`,
);

console.log(`filters: ${filterGroups.length} groups`);

// ── Landing ──────────────────────────────────────────────────────────────
const landingSrc = fs.readFileSync(
  path.join(backend, "src/lib/crm/landing-content-defaults.ts"),
  "utf8",
);

// Strip TS imports / aliases; keep helpers + array + push as plain JS
let code = landingSrc
  .replace(/import\s+type\s+\{[\s\S]*?\}\s+from\s+"[^"]+";\s*/g, "")
  .replace(/type PageKey\s*=\s*[^;]+;\s*/g, "")
  .replace(/type SectionType\s*=\s*[^;]+;\s*/g, "")
  .replace(/export type LandingSectionDefault\s*=\s*\{[\s\S]*?\};\s*/g, "")
  .replace(/: PageKey/g, "")
  .replace(/: SectionType/g, "")
  .replace(/: LandingSectionDefault(?:\[\])?/g, "")
  .replace(/: Record<string, unknown>/g, "")
  .replace(/: string/g, "")
  .replace(/: number/g, "")
  .replace(/export const LANDING_CONTENT_DEFAULTS/, "const LANDING_CONTENT_DEFAULTS");

code += `\nreturn LANDING_CONTENT_DEFAULTS;\n`;

let defaults;
try {
  defaults = new Function(`${code}`)();
} catch (err) {
  console.error("Failed to eval landing defaults. Snippet:\n", code.slice(0, 400));
  throw err;
}

function fillSkus(section) {
  const payload = { ...section.payload };
  if ("productSkus" in payload) {
    if (section.pageKey.includes("silver")) payload.productSkus = [...SKUS.silver, ...SKUS.gift];
    else if (section.pageKey.includes("rudraksh") || section.pageKey.includes("five-mukhi"))
      payload.productSkus = [...SKUS.rud, ...SKUS.gift];
    else if (section.pageKey.includes("gem")) payload.productSkus = [...SKUS.gem];
    else if (section.pageKey.includes("gift") || section.pageKey.includes("corporate"))
      payload.productSkus = [...SKUS.gift, ...SKUS.gold];
    else if (section.sectionKey === "signature" || section.pageKey === "signature-collection")
      payload.productSkus = [...SKUS.gold, ...SKUS.silver, ...SKUS.rud];
    else payload.productSkus = [...SKUS.mix];
  }
  if ("featuredSku" in payload && (payload.featuredSku == null || payload.featuredSku === "")) {
    payload.featuredSku = SKUS.gold[0];
  }
  if ("relatedSkus" in payload) {
    payload.relatedSkus = [...SKUS.mix].slice(0, 4);
  }
  return payload;
}

const sections = defaults.map((s, i) => ({
  id: `ls_${s.pageKey.replace(/-/g, "_")}_${s.sectionKey.replace(/-/g, "_")}_${i}`,
  pageKey: s.pageKey,
  sectionKey: s.sectionKey,
  type: s.type,
  label: s.label,
  sortOrder: s.sortOrder,
  enabled: true,
  payload: fillSkus(s),
}));

// Extra demo-friendly testimonials section on home
sections.push({
  id: "ls_home_customer_experiences",
  pageKey: "home",
  sectionKey: "customer-experiences",
  type: "testimonials",
  label: "Customer experiences",
  sortOrder: 10,
  enabled: true,
  payload: {
    eyebrow: "WORDS WORTH KEEPING",
    title: "Words worth keeping.",
    subtitle: "Stories from customers who chose Bilva for life's meaningful moments.",
    items: [
      {
        quote: "The Lakshmi coin arrived beautifully boxed — our family keepsake for Diwali.",
        who: "Priya N. · Bengaluru",
        occasion: "Festival",
      },
      {
        quote: "Corporate sets looked premium and the team handled custom engraving smoothly.",
        who: "Arjun P. · Mumbai",
        occasion: "Corporate",
      },
      {
        quote: "Clear purity details and live pricing made buying gold online feel trustworthy.",
        who: "Meera S. · Pune",
        occasion: "Milestone",
      },
      {
        quote: "Rudraksh selection guidance was thoughtful — not a hard sell.",
        who: "Vikram I. · Chennai",
        occasion: "Blessings",
      },
    ],
  },
});

const pages = [...new Set(sections.map((s) => s.pageKey))].sort();
const types = [...new Set(sections.map((s) => s.type))].sort();

fs.writeFileSync(
  path.join(root, "src/lib/crm-demo-landing-content.ts"),
  `import type { LandingSection } from "@/lib/crm-api";

/** Static landing / site-content sections for CRM demo mode. */
export const DEMO_LANDING_SECTIONS: LandingSection[] = ${JSON.stringify(sections, null, 2)};

export const DEMO_LANDING_PAGES = ${JSON.stringify(pages, null, 2)} as const;

export const DEMO_LANDING_TYPES = ${JSON.stringify(types, null, 2)} as const;
`,
);

console.log(`landing: ${sections.length} sections across ${pages.length} pages`);
