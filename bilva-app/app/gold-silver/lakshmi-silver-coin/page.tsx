import { redirect } from "next/navigation";

export default async function Page({searchParams}: {searchParams: Promise<{sku?: string | string[]}>}) {
  const {sku} = await searchParams;
  const id = (Array.isArray(sku) ? sku[0] : sku)?.trim();
  redirect(id ? "/products/" + encodeURIComponent(id) : "/gold-silver/silver-coins-and-bars");
}
