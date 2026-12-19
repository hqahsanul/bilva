"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Diameter,
  FileText,
  Heart,
  Leaf,
  MapPin,
  Microscope,
  Minus,
  Mountain,
  Plus,
  ShoppingBag,
  X,
} from "lucide-react";
import { FIVE_MUKHI_DATA as data } from "@/data/bilva/five-mukhi-rudraksha";
import { productDesigns, rudrakshaCopy as copy } from "@/data/bilva/product-details";
import { BAG_PATH, CHECKOUT_PATH } from "@/lib/bilva-collection-routes";
import { formatInrRate, type CatalogProductCard as Product } from "@/lib/bilva-landing-content";
import { enquiry, productDesignFamily } from "@/lib/bilva-product-design";
import { useProductPurchase, type SelectionProps } from "./selection";
import s from "@/styles/bilva/rudraksha.module.css";

type Props = Pick<SelectionProps, "product" | "alternatives">;
const beadSku = "BLW-RUD-5MUKHI";
const malaSku = "BLW-RUD-MALA";
const braceletSku = "BLW-HOME-RD";
const recommendations = ["BLW-RUD-3", "BLW-RUD-6", malaSku, beadSku, braceletSku];

function form(p: Product) {
  return p.title.match(/bracelet|mala|pendant|gift set/i)?.[0] || "Single Bead";
}
function diameter(p: Product) {
  return (
    [p.title, p.description, p.subtitle].join(" ").match(/\b(\d+(?:\.\d+)?)\s*mm/i)?.[1] ??
    (p.sku === beadSku ? "18" : null)
  );
}

function Facts({ product: p }: { product: Product }) {
  const preview = useRef<HTMLDialogElement>(null);
  const isFive = p.sku === beadSku;
  const bracelet = p.sku === braceletSku;
  const size = diameter(p);
  const specs = isFive
    ? data.product.specs
    : [
        { label: "Beads", value: bracelet ? "Natural Rudraksha" : p.subtitle || "Rudraksha" },
        data.product.specs[1]!,
        { label: "Bead Size", value: size ? size + " mm" : "Confirm with Bilva" },
        { label: "Stringing Choice", value: form(p) },
      ];
  const icons = [Leaf, Mountain, Diameter];
  return (
    <div className={s["facts"]}>
      <p className={s["label"]}>{data.product.eyebrow}</p>
      <h1>{p.title}</h1>
      <p className={s["description"]}>
        {isFive
          ? data.product.description
          : bracelet
            ? copy.braceletDescription
            : p.description || p.subtitle}
      </p>
      <dl>
        {specs.map((spec, i) => {
          const Icon = icons[i];
          return (
            <div key={spec.label}>
              <dt>
                {Icon ? (
                  <Icon />
                ) : (
                  <svg viewBox="0 0 32 24" fill="none" stroke="currentColor" aria-hidden="true">
                    {[4, 10, 16, 22, 28].map((x, j) => (
                      <circle key={x} cx={x} cy={[14, 16, 15, 12, 8][j]} r="3.2" />
                    ))}
                  </svg>
                )}
                {spec.label}
              </dt>
              <dd>
                {spec.value}
                {"valueHint" in spec && spec.valueHint && (
                  <>
                    <br />
                    {spec.valueHint}
                  </>
                )}
              </dd>
            </div>
          );
        })}
      </dl>
      <p className={s["note"]}>
        {isFive ? data.product.note : bracelet ? copy.braceletNote : copy.note}
      </p>
      {!isFive && p.imageSrc && (
        <button className={s["photo"]} onClick={() => preview.current?.showModal()}>
          <Image src={p.imageSrc} alt="" width={100} height={100} />
          View product photo <ArrowRight />
        </button>
      )}
      <dialog
        ref={preview}
        className={s["preview"]}
        aria-label={p.title}
        onClick={() => preview.current?.close()}
      >
        {p.imageSrc && <Image src={p.imageSrc} alt={p.imageAlt || p.title} fill sizes="75vw" />}
        <button aria-label="Close photo">
          <X />
        </button>
      </dialog>
    </div>
  );
}

function Pin({ product }: { product: Product }) {
  const [pin, setPin] = useState("");
  const [checked, setChecked] = useState(false);
  return (
    <form
      className={s["pin"]}
      onSubmit={(e) => {
        e.preventDefault();
        setChecked(true);
      }}
    >
      <div>
        <MapPin />
        <input
          aria-label="Delivery PIN"
          inputMode="numeric"
          required
          pattern="[1-9][0-9]{5}"
          value={pin}
          onChange={(e) => {
            setPin(e.target.value.replace(/\D/g, "").slice(0, 6));
            setChecked(false);
          }}
          placeholder={data.purchase.deliveryPlaceholder}
        />
        <button aria-label="Check PIN">
          <ArrowRight />
        </button>
      </div>
      {checked && (
        <p role="status">
          Valid PIN format.{" "}
          <Link href={enquiry(product, "Please confirm delivery to PIN " + pin)}>
            Confirm delivery with Bilva →
          </Link>
        </p>
      )}
    </form>
  );
}

function Purchase({ product: p, alternatives }: Props) {
  const { qty, setQty, cap, inBag, entry, wish, unit, disabled, purchase } = useProductPurchase(p);
  const size = diameter(p);
  const options = data.purchase;
  const sizes = Array.from(new Set([...options.beadSizes, ...(size ? [size + " mm"] : [])]));
  const forms = [
    p,
    ...[beadSku, malaSku].flatMap((sku) =>
      alternatives.filter((a) => a.sku === sku && form(a) !== form(p)),
    ),
  ];
  const [request, setRequest] = useState("");
  function option(label: string, selected: boolean, group: string) {
    const subject = group + " — " + label;
    return selected ? (
      <span key={label}>{label}</span>
    ) : (
      <button
        key={label}
        aria-pressed={request === subject}
        onClick={() => setRequest(request === subject ? "" : subject)}
      >
        {label}
      </button>
    );
  }
  return (
    <aside className={s["purchase"]}>
      <h2>{options.title}</h2>
      <fieldset>
        <legend>
          {options.beadSizeLabel}
          {!size && " · Enquire"}
        </legend>
        <div>{sizes.map((label) => option(label, label === size + " mm", "Bead size"))}</div>
      </fieldset>
      <fieldset>
        <legend>Form</legend>
        <div>
          {forms.map((a) =>
            a === p ? (
              <span key={a.sku}>{form(a)}</span>
            ) : (
              <Link key={a.sku} href={a.href}>
                {form(a)}
              </Link>
            ),
          )}
        </div>
      </fieldset>
      <fieldset>
        <legend>Threading / Case</legend>
        <div>
          {options.threading.map((label, i) =>
            option(label, i === (/mala/i.test(p.title) ? 1 : 0), "Threading / Case"),
          )}
        </div>
      </fieldset>
      {request && (
        <p className={s["request"]} role="status">
          <Link href={enquiry(p, "Please confirm availability and price for " + request)}>
            Enquire about {request} →
          </Link>
          <br />
          Your bag selection is unchanged.
        </p>
      )}
      <div className={s["qty"]}>
        <strong>Quantity</strong>
        <div>
          <button
            aria-label="Decrease quantity"
            disabled={qty <= 1}
            onClick={() => setQty(qty - 1)}
          >
            <Minus />
          </button>
          {qty}
          <button
            aria-label="Increase quantity"
            disabled={qty >= cap}
            onClick={() => setQty(qty + 1)}
          >
            <Plus />
          </button>
        </div>
        <button
          aria-label="Save to wishlist"
          aria-pressed={wish.has(p.sku)}
          disabled={!wish.ready}
          onClick={() => wish.toggle(entry)}
        >
          <Heart fill={wish.has(p.sku) ? "currentColor" : "none"} />
        </button>
      </div>
      <div className={s["price"]} aria-live="polite">
        <strong>{qty > 1 ? "Total price" : options.priceLabel}</strong>
        <p>{unit > 0 ? formatInrRate(unit * qty) : "On request"}</p>
      </div>
      <div className={s["actions"]}>
        {cap === 0 ? (
          inBag ? (
            <Link href={BAG_PATH}>Available quantity already in bag →</Link>
          ) : (
            <p>Out of stock</p>
          )
        ) : unit > 0 ? (
          <>
            <button disabled={disabled} onClick={() => purchase(BAG_PATH)}>
              <ShoppingBag />
              {options.addToBag}
            </button>
            <button disabled={disabled} onClick={() => purchase(CHECKOUT_PATH)}>
              {options.buyNow}
            </button>
          </>
        ) : (
          <Link href={enquiry(p, "Please confirm pricing")}>Request price →</Link>
        )}
      </div>
      <Pin product={p} />
    </aside>
  );
}

function Authenticity({ product: p }: { product: Product }) {
  const icons = [Microscope, FileText, BookOpen];
  const docs = p.certificates?.filter((doc) => /^(https?:\/\/|\/(?!\/))/i.test(doc.url)) ?? [];
  const patterns = [/microscop/i, /report|certificate/i, /care/i];
  return (
    <section className={s["auth"]}>
      <h2>{data.authenticity.title}</h2>
      <p>{copy.documents}</p>
      <div>
        {data.authenticity.cards.map((card, i) => {
          const Icon = icons[i]!;
          const doc = docs.find((d) => patterns[i]!.test(d.name));
          return (
            <Link
              key={card.id}
              href={doc?.url ?? enquiry(p, "Please share " + card.title)}
              title={doc?.name ?? "Request " + card.title + " from Bilva"}
            >
              <Icon />
              <h3>{card.title}</h3>
              <span>{doc ? "View document" : card.caption}</span>
            </Link>
          );
        })}
      </div>
      {docs
        .filter((d) => !patterns.some((pattern) => pattern.test(d.name)))
        .map((d) => (
          <a key={d.url} href={d.url}>
            {d.name} ↗
          </a>
        ))}
    </section>
  );
}

function Reviews() {
  const [slide, setSlide] = useState(0);
  const n = copy.reviews.length;
  return (
    <section className={s["reviews"]}>
      <p className={s["label"]}>{data.reviews.eyebrow}</p>
      <h2>{data.reviews.title}</h2>
      <div>
        <button aria-label="Previous review" onClick={() => setSlide((slide + n - 1) % n)}>
          <ArrowLeft />
        </button>
        <p aria-live="polite">{copy.reviews[slide]}</p>
        <button aria-label="Next review" onClick={() => setSlide((slide + 1) % n)}>
          <ArrowRight />
        </button>
      </div>
      <footer>
        {copy.reviews.map((q, i) => (
          <button
            key={q}
            aria-label={"Review " + (i + 1)}
            aria-pressed={slide === i}
            onClick={() => setSlide(i)}
          />
        ))}
      </footer>
    </section>
  );
}

function Related({ products }: { products: Product[] }) {
  const items = [...products]
    .sort(
      (a, b) =>
        (recommendations.indexOf(a.sku) + 1 || 99) - (recommendations.indexOf(b.sku) + 1 || 99),
    )
    .slice(0, 3);
  if (!items.length) return null;
  return (
    <section className={s["related"]}>
      <p className={s["label"]}>Explore More</p>
      <h2>{data.related.title}</h2>
      <div>
        {items.map((p) => {
          const photo = data.related.items[recommendations.indexOf(p.sku)]?.imageSrc;
          return (
            <Link key={p.sku} href={p.href}>
              <Image
                src={photo || p.imageSrc}
                width={660}
                height={430}
                sizes="(max-width: 680px) 75vw, 30vw"
                alt={p.title}
              />
              <h3>{p.title}</h3>
              <p>
                {photo
                  ? p.sku === malaSku
                    ? "Natural Rudraksha Mala"
                    : "Natural Rudraksha"
                  : p.subtitle}
              </p>
              <span>
                View Product <ArrowRight />
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

export function RudrakshaDetails({ product, alternatives }: Props) {
  const products = alternatives.filter((a) => productDesignFamily(a) === "rudraksh");
  return (
    <div className={"bilva-frame " + s["root"]}>
      <section className={s["hero"]}>
        <Image
          src={data.hero.imageSrc}
          alt={data.hero.imageAlt}
          fill
          priority
          quality={94}
          sizes="100vw"
        />
        <p>{productDesigns.rudraksh.headline}</p>
      </section>
      <section className={s["split"]}>
        <Facts product={product} />
        <Purchase product={product} alternatives={products} />
      </section>
      <Authenticity product={product} />
      <Reviews />
      <Related products={products} />
      <section className={s["faq"]}>
        <p className={s["label"]}>Support</p>
        <h2>{data.faq.title}</h2>
        {data.faq.items.map((item) => (
          <details key={item.id}>
            <summary>
              {item.question}
              <Plus />
            </summary>
            <p>{item.answer}</p>
          </details>
        ))}
      </section>
    </div>
  );
}
