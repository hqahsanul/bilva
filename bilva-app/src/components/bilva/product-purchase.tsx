"use client";
import Image from "next/image";
import Link from "next/link";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useBilvaBag } from "@/lib/bilva-bag-store";
import { useBilvaWishlist } from "@/lib/bilva-wishlist-store";
import { formatInr } from "@/lib/bilva-account-commerce";
import type { CatalogProductCard } from "@/lib/bilva-landing-content";

export function ProductPurchase({ product: p }: { product: CatalogProductCard }) {
  useEffect(() => {
    try {
      const seen: string[] = JSON.parse(sessionStorage.getItem("bilva:recent") ?? "[]");
      sessionStorage.setItem("bilva:recent", JSON.stringify([p.sku,...seen.filter(id => id !== p.sku)].slice(0,8)));
    } catch { /* Browsing works without session storage. */ }
  }, [p.sku]);
  const [image, setImage] = useState(p.imageSrc);
  const [qty, setQty] = useState(1);
  const bag = useBilvaBag(),
    wish = useBilvaWishlist(),
    router = useRouter();
  const entry = {
    id: p.sku,
    title: p.title,
    subtitle: p.subtitle,
    href: p.href,
    image: p.imageSrc,
    alt: p.imageAlt,
    price: p.price,
    unitPrice: p.numericPrice,
  };
  const remaining =
    Math.min(20, p.stock ?? 20) - (bag.items.find((l) => l.id === p.sku)?.quantity || 0);
  return (
    <section className="bilva-shell py-10 text-[#14382c]">
      <Link className="underline" href="/search">
        Browse pieces
      </Link>
      <div className="mt-6 grid gap-10 md:grid-cols-2">
        <div>
          <div className="relative aspect-square overflow-hidden rounded-2xl bg-[#f7f4ed]">
            <Image
              fill
              alt={p.imageAlt}
              src={image}
              className="object-contain"
              sizes="(max-width:768px) 100vw,50vw"
            />
          </div>
          <div className="mt-4 flex gap-3">
            {(p.photos ?? []).map((url, i) => (
              <button key={url + i} aria-label={"Photo " + (i + 1)} onClick={() => setImage(url)}>
                <Image className="rounded-lg" src={url} alt="" width={68} height={68} />
              </button>
            ))}
          </div>
        </div>
        <div className="self-center">
          <p className="text-sm uppercase tracking-widest">
            {p.category} · {p.sku}
          </p>
          <h1 className="my-4 font-serif text-4xl">{p.title}</h1>
          <p>{p.subtitle}</p>
          <p className="my-5">{p.description}</p>
          <strong className="text-2xl">{formatInr(p.numericPrice * qty)}</strong>
          <p className="mt-2 text-sm">
            Includes applicable charges and tax. Price checked again at checkout.
          </p>
          <div className="my-6 flex items-center gap-4">
            <button
              className="rounded-lg border px-4 py-2"
              disabled={qty === 1}
              onClick={() => setQty(qty - 1)}
            >
              −
            </button>
            {qty}
            <button
              className="rounded-lg border px-4 py-2"
              disabled={qty >= remaining}
              onClick={() => setQty(qty + 1)}
            >
              +
            </button>
          </div>
          <div className="flex gap-3">
            <button
              disabled={!bag.ready || qty > remaining}
              className="rounded-lg bg-[#14382c] px-6 py-3 text-white disabled:opacity-50"
              onClick={() => {
                bag.add({ ...entry, quantity: qty });
                router.push("/bag");
              }}
            >
              Add to bag
            </button>
            <button className="rounded-lg border px-6 py-3" onClick={() => wish.toggle(entry)}>
              {wish.has(p.sku) ? "Remove from wishlist" : "Save piece"}
            </button>
          </div>
          {qty > remaining && <Link href="/bag">Available quantity already in bag · View bag</Link>}
          {p.certificates?.map(
            (d) =>
              /^https?:\/\//.test(d.url) && (
                <a
                  className="mt-5 block underline"
                  key={d.url}
                  href={d.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {d.name}
                </a>
              ),
          )}
        </div>
      </div>
    </section>
  );
}
