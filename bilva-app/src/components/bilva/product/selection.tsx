"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  FileText,
  Gift,
  Heart,
  MapPin,
  Minus,
  Plus,
  ShoppingBag,
  Truck,
  Package,
  Headphones,
} from "lucide-react";
import { BilvaCorporateEnquiryPage } from "../corporate/bilva-corporate-enquiry-page";
import { CORPORATE_GIFTING_DATA } from "@/data/bilva/corporate-gifting";
import { productDesigns } from "@/data/bilva/product-details";
import { BAG_PATH, CHECKOUT_PATH } from "@/lib/bilva-collection-routes";
import { useBilvaBag } from "@/lib/bilva-bag-store";
import { useBilvaWishlist } from "@/lib/bilva-wishlist-store";
import { formatInrRate, type CatalogProductCard as Product } from "@/lib/bilva-landing-content";
import { enquiry, productDesignFamily, stoneWeight } from "@/lib/bilva-product-design";
import s from "@/styles/bilva/product.module.css";

export type SelectionProps = {
  product: Product;
  weights: Product[];
  alternatives: Product[];
  ratePerGram?: number | null;
};

function Delivery({ product }: { product: Product }) {
  const [pin, setPin] = useState("");
  const [show, setShow] = useState(false);
  const gold = productDesignFamily(product) === "gold";
  return (
    <form
      className={s["delivery"]}
      onSubmit={(e) => {
        e.preventDefault();
        setShow(true);
      }}
    >
      <label>
        {!gold && <MapPin size={21} />}Check delivery by PIN
        <span>
          <input
            value={pin}
            onChange={(e) => {
              setPin(e.target.value.replace(/\D/g, "").slice(0, 6));
              setShow(false);
            }}
            inputMode="numeric"
            required
            pattern="[1-9][0-9]{5}"
            placeholder={gold ? "Enter 6-digit PIN" : "Enter PIN"}
          />
          <button aria-label="Check PIN">{gold ? "Check" : <ArrowRight size={20} />}</button>
        </span>
      </label>
      {show ? (
        <p role="status">
          PIN format verified.{" "}
          <Link
            className="underline"
            href={enquiry(product, "Please confirm delivery to PIN " + pin)}
          >
            Confirm availability with Bilva
          </Link>
        </p>
      ) : (
        gold && (
          <p>
            <Truck size={20} />
            Delivery timing depends on your location.
          </p>
        )
      )}
    </form>
  );
}

function Corporate({ product }: { product: Product }) {
  const config = CORPORATE_GIFTING_DATA.configurator;
  const [quantity, setQuantity] = useState("25");
  const [units, setUnits] = useState("");
  const [finish, setFinish] = useState("Gold");
  const [branding, setBranding] = useState("Yes");
  const [region, setRegion] = useState("");
  const [open, setOpen] = useState(false);
  const count = quantity === "Custom" ? units : quantity;
  const choices = (
    label: string,
    values: readonly string[],
    selected: string,
    choose: (v: string) => void,
  ) => (
    <fieldset>
      <legend>{label}</legend>
      <div className={s["chips"]}>
        {values.map((v) => (
          <button type="button" key={v} aria-pressed={selected === v} onClick={() => choose(v)}>
            {v}
          </button>
        ))}
      </div>
    </fieldset>
  );
  return (
    <aside className={s["panel"]}>
      {open ? (
        <>
          <button onClick={() => setOpen(false)}>← Edit requirements</button>
          <BilvaCorporateEnquiryPage
            embedded
            initialUnits={count}
            initialRequirements={[
              `${product.title} (${product.sku})`,
              count + " units",
              finish,
              "Brand personalisation — " + branding,
              region,
            ]
              .filter(Boolean)
              .join(" · ")}
          />
        </>
      ) : (
        <form
          className={s["corporate"]}
          onSubmit={(e) => {
            e.preventDefault();
            setOpen(true);
          }}
        >
          <div>
            <span className={s["label"]}>{config.eyebrow}</span>
            <p>{config.subtitle}</p>
          </div>
          {choices(config.quantityLabel, config.quantities, quantity, setQuantity)}
          {quantity === "Custom" && (
            <input
              type="number"
              aria-label="Custom units"
              placeholder="Enter units"
              min="1"
              required
              value={units}
              onChange={(e) => setUnits(e.target.value)}
            />
          )}
          {choices("Finish", config.finishes, finish, setFinish)}
          {choices(config.personalizationLabel, config.personalizations, branding, setBranding)}
          <div className={s["quote"]}>
            <span className={s["label"]}>{config.indicativePricing.label}</span>
            <h2>{config.indicativePricing.title}</h2>
            <p>{config.indicativePricing.subtext}</p>
          </div>
          <button className={s["primary"]}>{config.primaryCta}</button>
          <Link
            className={s["secondary"]}
            href={enquiry(product, "I would like to speak to a gifting specialist")}
          >
            <Headphones />
            {config.secondaryCta}
          </Link>
          <label className={s["region"]}>
            <Truck size={22} />
            Delivery region
            <select value={region} onChange={(e) => setRegion(e.target.value)}>
              {config.regions.map((v, i) => (
                <option key={v} value={i ? v : ""}>
                  {v}
                </option>
              ))}
            </select>
          </label>
        </form>
      )}
    </aside>
  );
}

function Metal({ product: p, weights }: Pick<SelectionProps, "product" | "weights">) {
  const silver = productDesignFamily(p) === "silver";
  const [pack, setPack] = useState(false);
  const variants = [p, ...weights];
  const requested = silver ? (/lakshmi/i.test(p.title) ? [10, 20, 50, 100] : []) : [1, 2, 5, 10];
  const sizes = Array.from(new Set([...requested, ...variants.map((item) => item.weightG ?? 0)]))
    .filter(Boolean)
    .sort((a, b) => a - b);
  return (
    <>
      {p.weightG ? (
        <fieldset>
          <legend>{silver ? "Select weight (Silver " + (p.purity || "") + ")" : "Weight"}</legend>
          <div className={s["chips"]}>
            {sizes.map((size) => {
              const item = variants.find((candidate) => candidate.weightG === size);
              if (item === p) return <span key={size}>{size} g</span>;
              if (item)
                return (
                  <Link key={size} href={item.href}>
                    {size} g
                  </Link>
                );
              return (
                <Link
                  key={size}
                  aria-label={`Enquire about ${size} g`}
                  title="Enquire about availability"
                  href={enquiry(p, `Please confirm availability in ${size} g`)}
                >
                  {size} g{silver && " ↗"}
                </Link>
              );
            })}
            {sizes.length === 1 && (
              <Link href={enquiry(p, "Please confirm other available weights")}>
                Other weights ↗
              </Link>
            )}
          </div>
        </fieldset>
      ) : null}
      <fieldset>
        <legend>{silver ? "Select packaging" : "Packaging"}</legend>
        <div className={silver ? s["pack"] : s["chips"]}>
          <button aria-pressed={!pack} onClick={() => setPack(false)}>
            {silver ? (
              <>
                <Package />
                <span>
                  Standard packaging<small>As supplied with this piece</small>
                </span>
              </>
            ) : (
              "Classic case"
            )}
          </button>
          <button aria-pressed={pack} onClick={() => setPack(true)}>
            {silver ? (
              <>
                <Gift />
                <span>
                  Bilva Gift Box<small>Request premium presentation</small>
                </span>
              </>
            ) : (
              "Gift presentation"
            )}
          </button>
        </div>
        {pack && (
          <p className={s["notice"]}>
            <Link href={enquiry(p, "Please confirm gift packaging and any additional cost")}>
              Request gift packaging ↗
            </Link>{" "}
            · Confirm separately before checkout.
          </p>
        )}
      </fieldset>
    </>
  );
}

function Bead({ product: p, alternatives }: Pick<SelectionProps, "product" | "alternatives">) {
  const size = p.description?.match(/\d+\s*mm/i)?.[0];
  const mala = /mala/i.test(p.title);
  const other = alternatives.find((a) =>
    mala ? /^(five|5) mukhi/i.test(a.title) : /mala/i.test(a.title),
  );
  return (
    <>
      <fieldset>
        <legend>Bead size (diameter)</legend>
        <div className={s["chips"]}>
          {size ? (
            Array.from(new Set([16, 18, 20, parseInt(size)]))
              .sort((a, b) => a - b)
              .map((mm) =>
                mm === parseInt(size) ? (
                  <span key={mm}>{size}</span>
                ) : (
                  <Link
                    key={mm}
                    aria-label={`Enquire about ${mm} mm`}
                    href={enquiry(p, `Please confirm availability in ${mm} mm`)}
                  >
                    {mm} mm ↗
                  </Link>
                ),
              )
          ) : (
            <Link href={enquiry(p, "Which bead sizes are available?")}>Ask about sizes ↗</Link>
          )}
        </div>
      </fieldset>
      <fieldset>
        <legend>Form</legend>
        <div className={s["chips"]}>
          <span>
            {mala ? "Mala" : /pendant|bracelet|gift/i.test(p.title) ? p.subtitle : "Single bead"}
          </span>
          {other && <Link href={other.href}>{mala ? "Single bead" : "Mala"}</Link>}
        </div>
      </fieldset>
      <fieldset>
        <legend>Threading / Case</legend>
        <div className={s["chips"]}>
          <Link href={enquiry(p, "Please confirm threading options")}>With thread ↗</Link>
          <Link href={enquiry(p, "Please confirm case options")}>With case ↗</Link>
        </div>
      </fieldset>
    </>
  );
}

function Stone({ product: p, alternatives }: Pick<SelectionProps, "product" | "alternatives">) {
  const router = useRouter();
  const coloured = productDesignFamily(p) === "coloured";
  const group = [
    p,
    ...alternatives.filter((a) => productDesignFamily(a) === productDesignFamily(p)),
  ];
  const name = (item: Product) => item.title.replace(/^Natural /i, "");
  const same = group.filter((item) => name(item).split(" ")[0] === name(p).split(" ")[0]);
  return coloured ? (
    <>
      <fieldset>
        <legend>Stone variation</legend>
        <div className={s["shades"]}>
          {group.slice(0, 3).map((item) => (
            <Link href={item.href} key={item.sku} aria-current={item === p ? "page" : undefined}>
              <span
                aria-hidden
                className={s["swatch"]}
                data-stone={
                  /ruby/i.test(item.title)
                    ? "ruby"
                    : /emerald/i.test(item.title)
                      ? "emerald"
                      : "mixed"
                }
                data-round={/round|oval/i.test(item.description ?? "")}
              />
              {name(item)}
            </Link>
          ))}
        </div>
      </fieldset>
      {stoneWeight(p) && (
        <fieldset>
          <legend>Carat</legend>
          <div className={s["chips"]}>
            {same.map((item) =>
              item === p ? (
                <span key={item.sku}>{stoneWeight(item)}</span>
              ) : (
                <Link key={item.sku} href={item.href}>
                  {stoneWeight(item)}
                </Link>
              ),
            )}
          </div>
        </fieldset>
      )}
      <label>
        Form
        <select
          value="loose"
          onChange={() => router.push(enquiry(p, "I’m interested in a mounting for this stone"))}
        >
          <option value="loose">{p.subtitle || "Loose stone"}</option>
          <option value="mount">Mounting enquiry</option>
        </select>
      </label>
    </>
  ) : (
    <>
      <label>
        Select Carat / Stone Variation
        <select value={p.href} onChange={(e) => router.push(e.target.value)}>
          {group.map((item) => (
            <option value={item.href} key={item.sku}>
              {[stoneWeight(item), item === p ? "(This stone)" : item.title]
                .filter(Boolean)
                .join(" ")}
            </option>
          ))}
        </select>
      </label>
      <fieldset>
        <legend>Choose Option</legend>
        <div className={s["chips"]}>
          <span>{p.subtitle || "Loose Stone"}</span>
          <Link href={enquiry(p, "Please advise on a mounting")}>Mounting Enquiry</Link>
        </div>
      </fieldset>
    </>
  );
}

export function useProductPurchase(p: Product) {
  const bag = useBilvaBag(),
    wish = useBilvaWishlist(),
    router = useRouter();
  const [qty, setQty] = useState(1);
  const inBag = bag.items.find((item) => item.id === p.sku)?.quantity ?? 0;
  const cap = Math.max(0, Math.min(20, p.stock ?? 20) - inBag);
  const entry = {
    id: p.sku,
    title: p.title,
    subtitle: p.subtitle,
    href: p.href,
    image: p.imageSrc,
    alt: p.imageAlt,
    price: p.price,
  };
  const unit = p.numericPrice;
  const disabled = !bag.ready || !(unit > 0) || qty > cap;
  function purchase(path: string) {
    if (disabled) return;
    bag.add({ ...entry, unitPrice: unit, quantity: qty });
    router.push(path);
  }
  return { qty, setQty, cap, inBag, entry, wish, unit, disabled, purchase };
}

export function Selection(props: SelectionProps) {
  const { product: p, ratePerGram: rate } = props;
  const family = productDesignFamily(p);
  const design = productDesigns[family];
  const { qty, setQty, cap, inBag, entry, wish, unit, disabled, purchase } = useProductPurchase(p);
  const gold = family === "gold",
    silver = family === "silver",
    gem = family === "gemstones";
  const corporate = family === "corporate";
  const price = (
    <div className={s["price"]} aria-live="polite">
      <div>
        {!gold && <strong>{qty > 1 ? "Total price" : "Price"}</strong>}
        <p>{unit > 0 ? formatInrRate(unit * qty) : "On request"}</p>
        {gold && <small>Final amount confirmed at checkout</small>}
      </div>
      {rate && rate > 0 ? (
        <div className={s["rate"]}>
          <span>
            Indicative {family} rate{gold && p.purity ? " (" + p.purity.split(" ")[0] + ")" : ""}{" "}
            <b>{formatInrRate(rate)} / g</b>
          </span>
          {gold && (
            <svg viewBox="0 0 148 34" width="26%" aria-hidden="true" fill="none">
              <title>Decorative illustration, not historical rates</title>
              <defs>
                <linearGradient id="rateFill" x2="0" y2="1">
                  <stop stopColor="#35763e" stopOpacity=".32" />
                  <stop offset="1" stopColor="#35763e" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path
                d="M2 29 Q16 18 29 20 T51 16 T74 18 T97 17 T121 14 Q129 15 144 5 V34H2Z"
                fill="url(#rateFill)"
              />
              <path
                d="M2 29 Q16 18 29 20 T51 16 T74 18 T97 17 T121 14 Q129 15 144 5"
                stroke="#125b3d"
                strokeWidth="2"
              />
              <circle cx="144" cy="5" r="3" fill="#125b3d" />
            </svg>
          )}
        </div>
      ) : null}
    </div>
  );
  const panel = (
    <aside className={s["panel"]}>
      {!silver && !gem && !corporate && <h2>{design.heading}</h2>}
      {gold && (
        <>
          <div>{[p.title, p.weightG ? p.weightG + " g" : ""].filter(Boolean).join(" · ")}</div>
          {price}
        </>
      )}
      {(gold || silver) && <Metal {...props} />}
      {family === "rudraksh" && <Bead {...props} />}
      {(gem || family === "coloured") && <Stone {...props} />}
      {family === "gifting" && (
        <Link href={enquiry(p, "Please advise on gift personalisation")}>
          Request gift personalisation ↗
        </Link>
      )}
      <div className={s["qty"]}>
        <div>
          <strong>Quantity</strong>
          <div className={s["step"]}>
            <button
              disabled={qty <= 1}
              aria-label="Decrease quantity"
              onClick={() => setQty(qty - 1)}
            >
              <Minus />
            </button>
            {qty}
            <button
              disabled={qty >= cap}
              aria-label="Increase quantity"
              onClick={() => setQty(qty + 1)}
            >
              <Plus />
            </button>
          </div>
        </div>
        <button
          className={s["heart"]}
          aria-label="Save to wishlist"
          disabled={!wish.ready}
          aria-pressed={wish.has(p.sku)}
          onClick={() => wish.toggle(entry)}
        >
          <Heart fill={wish.has(p.sku) ? "currentColor" : "none"} />
        </button>
      </div>
      {!gold && price}
      <div className={s["actions"]}>
        {gem && (
          <Link href={enquiry(p, "Please send the gem report")} className={s["primary"]}>
            <FileText />
            Request gem report
          </Link>
        )}
        {cap === 0 ? (
          inBag ? (
            <Link href={BAG_PATH}>Available quantity already in bag →</Link>
          ) : (
            <p>Out of stock</p>
          )
        ) : unit > 0 ? (
          <>
            <button
              className={gem ? s["secondary"] : s["primary"]}
              disabled={disabled}
              onClick={() => purchase(BAG_PATH)}
            >
              {!gold && <ShoppingBag />}Add to bag
            </button>
            <button
              className={gem ? s["buyLink"] : s["secondary"]}
              disabled={disabled}
              onClick={() => purchase(CHECKOUT_PATH)}
            >
              Buy now
            </button>
          </>
        ) : (
          <Link href={enquiry(p, "Please confirm pricing")}>Request price →</Link>
        )}
      </div>
      {!gem && <Delivery product={p} />}
    </aside>
  );
  return corporate ? (
    <div className={s["quoteColumn"]}>
      <Corporate product={p} />
      {unit > 0 && (
        <details>
          <summary>
            Order this piece directly · {p.price}
            <Plus size={18} />
          </summary>
          {panel}
        </details>
      )}
    </div>
  ) : (
    panel
  );
}
