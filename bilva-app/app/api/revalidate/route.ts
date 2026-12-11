import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Body = {
  secret?: string;
  tags?: string[];
  pageKey?: string | null;
};

/**
 * On-demand cache bust for landing CMS fetches.
 * Called by bilva-app-backend / bilva-backend after site-content writes.
 */
export async function POST(req: Request) {
  const expected = process.env["REVALIDATE_SECRET"]?.trim();
  let body: Body = {};
  try {
    body = (await req.json()) as Body;
  } catch {
    body = {};
  }

  const headerSecret = req.headers.get("x-revalidate-secret")?.trim();
  const provided = headerSecret || body.secret?.trim();
  if (expected && provided !== expected) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const tags = new Set<string>(["landing-content", "catalog-products"]);
  for (const tag of body.tags ?? []) {
    if (typeof tag === "string" && tag.trim()) tags.add(tag.trim());
  }
  if (body.pageKey && typeof body.pageKey === "string") {
    tags.add(`landing-content:${body.pageKey}`);
  }

  for (const tag of tags) revalidateTag(tag);

  return NextResponse.json({ ok: true, revalidated: [...tags] });
}
