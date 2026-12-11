import type { ReactNode } from "react";

import type { RichPagePayload } from "@/lib/bilva-landing-chrome-server";

export type LegalPageContent = {
  title: string;
  intro: string;
  sections: { title: string; body: ReactNode }[];
};

export function legalContentFromRich(
  fallback: LegalPageContent,
  rich?: RichPagePayload | null,
): LegalPageContent {
  if (!rich) return fallback;

  const title = rich.title?.trim() || fallback.title;
  const intro = rich.subtitle?.trim() || fallback.intro;

  const blocks = rich.blocks?.filter((b) => b.heading?.trim() || b.body?.trim());
  const sections =
    blocks?.length ?
      blocks.map((block, index) => ({
        title: block.heading?.trim() || `Section ${index + 1}`,
        body: <p>{block.body ?? ""}</p>,
      }))
    : fallback.sections;

  return { title, intro, sections };
}