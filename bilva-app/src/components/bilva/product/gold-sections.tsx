"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleUserRound,
  FileText,
  Heart,
  Info,
  Leaf,
  Sprout,
  Store,
  Truck,
  Wheat,
  X,
} from "lucide-react";
import { LAKSHMI_GOLD_COIN_DATA as gold } from "@/data/bilva/lakshmi-gold-coin";
import type { CatalogProductCard as Product } from "@/lib/bilva-landing-content";
import {
  CONTACT_PATH,
  GOLD_COINS_AND_BARS_PATH,
  POLICIES_PATH,
  REFUND_PATH,
} from "@/lib/bilva-collection-routes";
import { useBilvaWishlist } from "@/lib/bilva-wishlist-store";
import { enquiry } from "@/lib/bilva-product-design";
import s from "@/styles/bilva/gold-sections.module.css";

const { authenticity, reviews, related, support } = gold;
const number = (n: number) => String(n).padStart(2, "0");

function useSlides<T>(items: T[], label: string, visible: number) {
  const [start, setStart] = useState(0);
  const length = items.length;
  const current = length ? start % length : 0;
  const move = (by: number) => setStart((current + length + by) % length);
  const slides = [...items.slice(current), ...items.slice(0, current)].slice(0, visible);
  const controls = length > 1 && (
    <div className={s["controls"]}>
      <button aria-label={"Previous " + label} onClick={() => move(-1)}>
        <ChevronLeft />
      </button>
      {label !== "recommendation" && (
        <span aria-live="polite">
          {number(current + 1)}
          {label === "document" && " — " + number(((current + 2) % length) + 1)} / {number(length)}
        </span>
      )}
      <button aria-label={"Next " + label} onClick={() => move(1)}>
        <ChevronRight />
      </button>
    </div>
  );
  return { slides, controls };
}

function Assurances({ dark = false }: { dark?: boolean }) {
  return (
    <div className={s["assurances"]}>
      {dark ? (
        <>
          <span>
            <Wheat />
            {authenticity.trust[0]!.label}
          </span>
          <span>
            <Truck />
            {authenticity.trust[1]!.label}
          </span>
          <span>
            <FileText />
            {authenticity.trust[2]!.label}
          </span>
        </>
      ) : (
        <>
          <span>
            <Store />
            100-year retail heritage
          </span>
          <span>
            <FileText />
            Product-specific documentation
          </span>
          <span>
            <Truck />
            Secure fulfilment
          </span>
        </>
      )}
    </div>
  );
}

type Preview = (typeof authenticity.cards)[number];
function Paper({ card }: { card: Preview }) {
  return (
    <div className={s["paper"]} aria-hidden>
      <div>
        {card.id === "assay" ? <Sprout /> : <b>BILVA</b>}
        <em>{card.title}</em>
        {card.lines.map((line) => (
          <span key={line}>
            {line}
            <i />
          </span>
        ))}
      </div>
    </div>
  );
}

function Documents({ product }: { product: Product }) {
  const published = (product.certificates ?? []).map((doc, i) => ({
    ...authenticity.cards[2]!,
    id: "published" + i,
    title: doc.name,
    caption: doc.name,
    url: doc.url,
  }));
  const items = [
    ...published,
    ...authenticity.cards
      .filter(
        (card) => !published.some((doc) => doc.title.toLowerCase() === card.title.toLowerCase()),
      )
      .map((card) => ({ ...card, url: "" })),
  ];
  const { slides, controls } = useSlides(items, "document", 4);
  const dialog = useRef<HTMLDialogElement>(null);
  const [preview, setPreview] = useState<Preview>(authenticity.cards[0]!);
  return (
    <section id="documentation" className={s["docs"]}>
      <div className={s["heading"]}>
        <div>
          <h2>{authenticity.title}</h2>
          <p>{authenticity.intro}</p>
        </div>
        {controls}
      </div>
      <div className={s["documents"]}>
        {slides.map((card) => (
          <article key={card.id}>
            <Paper card={card} />
            <h3>{card.caption}</h3>
            {card.url ? (
              <a href={card.url} target="_blank" rel="noopener noreferrer">
                View document ↗
              </a>
            ) : (
              <button
                onClick={() => {
                  setPreview(card);
                  dialog.current?.showModal();
                }}
              >
                View preview ↗
              </button>
            )}
          </article>
        ))}
      </div>
      <p className={s["disclaimer"]}>{authenticity.note}</p>
      <Assurances dark />
      <dialog ref={dialog} className={s["modal"]} aria-label="Illustrative document preview">
        <button aria-label="Close preview" onClick={() => dialog.current?.close()}>
          <X />
        </button>
        <h3>Illustrative preview</h3>
        <Paper card={preview} />
        <p>{authenticity.note}</p>
        <Link href={enquiry(product, "Please confirm availability of the " + preview.title)}>
          Ask about this document →
        </Link>
      </dialog>
    </section>
  );
}

type StoryCard = (typeof reviews.cards)[number];
function Review({ card }: { card: StoryCard }) {
  return (
    <article className={s["review"]}>
      <span>{card.badge}</span>
      <blockquote>{card.quote}</blockquote>
      <div>
        <CircleUserRound />
        <p>
          <b>{card.name}</b>
          <small>{card.meta}</small>
        </p>
      </div>
    </article>
  );
}

function Stories({ product }: { product: Product }) {
  const { slides, controls } = useSlides(reviews.cards, "story", 2);
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <section className={s["stories"]}>
      <div className={s["intro"]}>
        <div className={s["label"]}>{reviews.eyebrow}</div>
        <h2>{reviews.title}</h2>
        <p>{reviews.intro}</p>
        <em>
          <Store />
          {reviews.source}
        </em>
        <small>
          <Info />
          {reviews.sourceNote}
        </small>
      </div>
      <div className={s["storyList"]}>
        <div>
          {slides.map((card) => (
            <Review key={card.id} card={card} />
          ))}
        </div>
        <div>
          {controls}
          <Link href={enquiry(product, "My experience with this piece")}>{reviews.share}</Link>
          <button className={s["outline"]} onClick={() => dialog.current?.showModal()}>
            {reviews.allStories}
            <ArrowRight />
          </button>
        </div>
      </div>
      <dialog ref={dialog} className={s["modal"]} aria-label="Customer stories">
        <button aria-label="Close stories" onClick={() => dialog.current?.close()}>
          <X />
        </button>
        <h3>{reviews.title}</h3>
        {reviews.cards.map((card) => (
          <Review key={card.id} card={card} />
        ))}
      </dialog>
    </section>
  );
}

function Recommendations({ items }: { items: Product[] }) {
  const { slides, controls } = useSlides(items, "recommendation", 3);
  const wish = useBilvaWishlist();
  return (
    <section className={s["related"]}>
      <div className={s["heading"]}>
        <div>
          <div className={s["label"]}>{related.eyebrow}</div>
          <h2>{related.title}</h2>
          <p>{related.intro}</p>
        </div>
        <Link href={GOLD_COINS_AND_BARS_PATH}>
          {related.explore}
          <ArrowRight />
        </Link>
        {controls}
      </div>
      <div className={s["tiles"]}>
        {slides.map((item, index) => (
          <article key={item.sku}>
            <button
              aria-label={"Save " + item.title}
              aria-pressed={wish.has(item.sku)}
              disabled={!wish.ready}
              onClick={() =>
                wish.toggle({
                  id: item.sku,
                  title: item.title,
                  subtitle: item.subtitle,
                  image: item.imageSrc,
                  alt: item.imageAlt,
                  href: item.href,
                  price: item.price,
                })
              }
            >
              <Heart fill={wish.has(item.sku) ? "currentColor" : "none"} />
            </button>
            <Link href={item.href}>
              <div className={s["photo"]}>
                <Image
                  src={item.imageSrc}
                  alt={item.imageAlt}
                  fill
                  sizes={index === 0 ? "46vw" : "25vw"}
                />
              </div>
              <div className={s["tileText"]}>
                <div>
                  {index === 0 && <small>Featured</small>}
                  <h3>{item.title}</h3>
                  <p>
                    {[item.purity, item.weightG && item.weightG + " g"]
                      .filter(Boolean)
                      .join(" · ") || item.subtitle}
                  </p>
                </div>
                <strong>{item.price}</strong>
                <span className={s["outline"]}>
                  View details
                  <ArrowRight />
                </span>
              </div>
            </Link>
          </article>
        ))}
      </div>
      <div className={s["help"]}>
        <Sprout />
        <b>{related.help}</b>
        <Link className={s["outline"]} href={GOLD_COINS_AND_BARS_PATH}>
          {related.browse}
          <ArrowRight />
        </Link>
        <span>
          {related.guidance} <Link href={CONTACT_PATH}>{related.guidanceAction}</Link>
        </span>
      </div>
    </section>
  );
}

function Guidance({ product }: { product: Product }) {
  return (
    <section className={s["guidance"]}>
      <div className={s["faq"]}>
        <div className={s["label"]}>Good to know</div>
        <h2>{support.title}</h2>
        {support.questions.map(([q, a], index) => (
          <details key={q} name="gold-faq" open={index === 0}>
            <summary>
              {q}
              <ChevronDown />
            </summary>
            <p>
              {a} {index === 3 && <Link href={REFUND_PATH}>View returns policy</Link>}
            </p>
          </details>
        ))}
      </div>
      <aside>
        <span>
          <Leaf />
          BILVA
        </span>
        <h3>{support.guidance}</h3>
        <p>{support.description}</p>
        <Link href={enquiry(product, "I would like some guidance")}>
          Speak with Bilva <ArrowRight />
        </Link>
        <Link href={POLICIES_PATH}>View our policies</Link>
      </aside>
      <Assurances />
      <em>{support.notice}</em>
    </section>
  );
}

export function GoldSections({
  product,
  related: items,
}: {
  product: Product;
  related: Product[];
}) {
  return (
    <div className={s["gold"]}>
      <Documents product={product} />
      <Stories product={product} />
      <Recommendations items={items} />
      <Guidance product={product} />
    </div>
  );
}
