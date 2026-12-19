"use client";
import { useState, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Gem,
  ImageIcon,
  MapPin,
  Plus,
  ShoppingBag,
  X,
  Zap,
} from "lucide-react";
import { stoneCopy as copy } from "@/data/bilva/colour-stones";
import { BAG_PATH, CHECKOUT_PATH } from "@/lib/bilva-collection-routes";
import { enquiry, stoneWeight, productDesignFamily } from "@/lib/bilva-product-design";
import type { CatalogProductCard as Product } from "@/lib/bilva-landing-content";
import { useProductPurchase, type SelectionProps } from "./selection";
import s from "@/styles/bilva/colour-stone.module.css";

function kind(p: Product) {
  if (/emerald/i.test(p.title)) return "Emerald";
  if (/ruby/i.test(p.title)) return "Ruby";
  if (/tourmaline/i.test(p.title)) return "Tourmaline";
  return p.title;
}
const shades: Record<string, string> = {
  Emerald: "Green",
  Ruby: "Red",
  Tourmaline: "Bi-colour",
  "Blue Sapphire": "Blue",
};
function shade(p: Product) {
  return /pink|rose/i.test(p.title)
    ? "Rose"
    : /green/i.test(p.title)
      ? "Green"
      : shades[kind(p)] || "Confirm with Bilva";
}
function photo(p: Product) {
  return /tourmaline/i.test(p.title)
    ? "/images/bilva/product/tourmaline.png"
    : shades[kind(p)]
      ? "/images/bilva/product/gems.webp"
      : p.imageSrc;
}
type Props = Pick<SelectionProps, "product" | "alternatives">;

function Choice({ product: p, alternatives }: Props) {
  const { purchase, disabled, unit, inBag, cap } = useProductPurchase(p);
  const [pin, setPin] = useState("");
  const [checked, setChecked] = useState(false);
  const [mount, setMount] = useState(false);
  const options = [p, ...alternatives.filter((a) => kind(a) === kind(p))];
  const weights = Array.from(
    new Set([
      ...options.map(stoneWeight).filter((v): v is string => !!v),
      "1.5 ct",
      "2.0 ct",
      "3.2 ct",
      "5.0 ct",
    ]),
  ).sort((a, b) => parseFloat(a) - parseFloat(b));
  const available = weights.filter((w) => options.some((a) => stoneWeight(a) === w));
  const shown = weights.filter(
    (w) =>
      available.includes(w) ||
      weights.filter((t) => !available.includes(t)).indexOf(w) < 4 - available.length,
  );
  const palette = Array.from(new Set(["Green", "Rose", "Bi-colour", shade(p)])).filter(
    (c) => c !== "Rose" || shade(p) !== "Red",
  );
  return (
    <aside className={s["panel"]}>
      <h2>Choose your stone</h2>
      <h3>Shade variant</h3>
      <div className={s["palette"]}>
        {palette.map((c) => {
          const item = options.find((a) => shade(a) === c);
          return (
            <Link
              key={c}
              aria-current={item === p ? "true" : undefined}
              title={item ? item.title : "Enquire about " + c}
              href={item?.href || enquiry(p, "Please advise on " + c + " shades")}
            >
              <i data-shade={c} />
              {c}
            </Link>
          );
        })}
      </div>
      <h3>Carat (illustrative)</h3>
      <div className={s["weights"]}>
        {shown.map((w) => {
          const a = options.find((item) => stoneWeight(item) === w);
          return (
            <Link
              key={w}
              aria-current={a === p ? "true" : undefined}
              title={a ? a.title : "Enquire about " + w}
              href={a?.href || enquiry(p, "Please confirm availability in " + w)}
            >
              {w}
            </Link>
          );
        })}
      </div>
      <h3>Form</h3>
      <label className={s["form"]}>
        <Gem />
        <select
          aria-label="Form"
          value={mount ? "mount" : "stone"}
          onChange={(e) => setMount(e.target.value === "mount")}
        >
          <option value="stone">{p.subtitle || "Loose Stone"}</option>
          <option value="mount">Mounting enquiry</option>
        </select>
        <ChevronDown />
      </label>
      <div className={s["price"]}>
        <em>Illustrative price</em>
        <p>{unit > 0 ? p.price.replace(/\.00$/, "") : "On request"}</p>
      </div>
      <div className={s["actions"]}>
        {mount || !unit ? (
          <Link href={enquiry(p, mount ? "Please advise on a mounting" : "Please confirm pricing")}>
            Contact Bilva <ArrowRight />
          </Link>
        ) : !cap ? (
          inBag ? (
            <Link href={BAG_PATH}>View bag</Link>
          ) : (
            <p>Out of stock</p>
          )
        ) : (
          <>
            <button disabled={disabled} onClick={() => purchase(BAG_PATH)}>
              <ShoppingBag /> Add to Bag
            </button>
            <button disabled={disabled} onClick={() => purchase(CHECKOUT_PATH)}>
              <Zap /> Buy Now
            </button>
          </>
        )}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setChecked(true);
        }}
      >
        <MapPin />
        Check delivery to your PIN
        <div>
          <input
            required
            pattern="[1-9][0-9]{5}"
            inputMode="numeric"
            aria-label="Delivery PIN"
            placeholder="Enter PIN"
            value={pin}
            onChange={(e) => {
              setChecked(false);
              setPin(e.target.value.replace(/\D/g, "").slice(0, 6));
            }}
          />
          <button aria-label="Check PIN">
            <ArrowRight />
          </button>
        </div>
      </form>
      {checked && (
        <Link className="underline" href={enquiry(p, "Please confirm delivery to PIN " + pin)}>
          Confirm delivery with Bilva →
        </Link>
      )}
    </aside>
  );
}

function Documents({ p }: { p: Product }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(0);
  const photos = Array.from(new Set([p.imageSrc, ...(p.photos || []), photo(p)].filter(Boolean)));
  const docs = p.certificates?.filter((a) => /^(https?:\/\/|\/(?!\/))/i.test(a.url)) || [];
  return (
    <section className={s["docs"]}>
      <h2>Authenticity, documented.</h2>
      <p>Key documents provided for your gemstone.</p>
      <div>
        {copy.documents.map((name, i) => {
          const Icon = [Gem, ClipboardCheck, ImageIcon][i]!;
          const doc = docs.find((a) => (i === 0 ? !/treat/i.test(a.name) : /treat/i.test(a.name)));
          const content = (
            <>
              <Icon />
              <strong>{name}</strong>
              <i />
            </>
          );
          return i === 2 ? (
            <button key={name} onClick={() => dialog.current?.showModal()}>
              {content}
            </button>
          ) : (
            <Link
              key={name}
              title={doc?.name || "Request " + name}
              href={doc?.url || enquiry(p, "Please share the " + name)}
            >
              {content}
            </Link>
          );
        })}
      </div>
      <dialog ref={dialog} aria-label={p.title + " photos"}>
        <Image fill src={photos[index]!} alt={p.title} sizes="90vw" />
        <button aria-label="Close" onClick={() => dialog.current?.close()}>
          <X />
        </button>
        {photos.length > 1 && (
          <button aria-label="Next photo" onClick={() => setIndex((index + 1) % photos.length)}>
            <ArrowRight />
          </button>
        )}
      </dialog>
    </section>
  );
}

export function ColourStoneDetails({ product: p, alternatives }: Props) {
  const [review, setReview] = useState(0);
  const name = kind(p);
  const cut =
    p.description?.match(/\b(Oval|Round|Pear|Cushion|Octagon|Cabochon|Emerald cut)\b/i)?.[0] ||
    p.shape ||
    "Confirm with Bilva";
  const facts = [
    ["Gemstone", name],
    ["Carat (illustrative)", stoneWeight(p) || "On request"],
    ["Cut", cut],
    ["Colour", shade(p)],
    ["Treatment status", "Pending"],
  ];
  const related = [...alternatives]
    .filter((a,i,all)=>all.findIndex(b=>kind(b)===kind(a))===i)
    .sort(
      (a, b) =>
        Number(productDesignFamily(b) === "coloured") -
        Number(productDesignFamily(a) === "coloured"),
    )
    .slice(0, 3);
  const description = copy.notes[name as keyof typeof copy.notes];
  const questions = [
    [
      "What is the cut of this stone?",
      p.title + " · " + cut + ". Ask for detailed photographs to see the shape and facets.",
    ],
    ...copy.faq,
  ];
  return (
    <div className={"bilva-frame " + s["root"]}>
      <section className={s["hero"]}>
        <Image
          src="/images/bilva/product/tourmaline.png"
          fill
          priority
          alt="Bi-colour tourmaline on a sunlit stone ledge"
          sizes="100vw"
        />
        <p>{copy.headline}</p>
      </section>
      <section className={s["split"]}>
        <article>
          <h3>Gemstone</h3>
          <h1>{p.title}</h1>
          <p>
            {p.description && p.description.length > 55
              ? p.description
              : description || p.description}
          </p>
          <dl>
            {facts.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </article>
        <Choice product={p} alternatives={alternatives} />
      </section>
      <Documents p={p} />
      <section className={s["reviews"]}>
        <div>
          <h3>Customer reviews</h3>
          <h2>
            Trusted
            <br />
            by collectors.
          </h2>
        </div>
        <div>
          <button aria-label="Previous review" onClick={() => setReview((review + 2) % 3)}>
            <ChevronLeft />
          </button>
          <p aria-live="polite">{copy.reviews[review]}</p>
          <button aria-label="Next review" onClick={() => setReview((review + 1) % 3)}>
            <ChevronRight />
          </button>
          <footer>
            {copy.reviews.map((q, i) => (
              <button
                key={q}
                aria-label={"Review " + (i + 1)}
                aria-pressed={review === i}
                onClick={() => setReview(i)}
              />
            ))}
          </footer>
        </div>
      </section>
      {!!related.length && (
        <section className={s["related"]}>
          <h3>Explore more</h3>
          <h2>Related colour stones.</h2>
          <div>
            {related.map((a) => (
              <Link key={a.sku} href={a.href}>
                <div data-tone={shade(a)}>
                  <Image src={photo(a)} alt={a.title} fill sizes="1500px" quality={92} />
                </div>
                <strong>
                  {a.title}
                  <ArrowRight />
                </strong>
                <h3>Colour stone</h3>
              </Link>
            ))}
          </div>
        </section>
      )}
      <section className={s["faq"]}>
        <div>
          <h3>FAQ / Support</h3>
          <h2>Have a question?</h2>
          <p>Quick answers to common questions about our gemstones.</p>
        </div>
        <div>
          {questions.map(([q, a]) => (
            <details key={q}>
              <summary>
                {q}
                <Plus />
              </summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
