"use client";
import { useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  BookOpen,
  CalendarDays,
  ChevronDown,
  FileText,
  Flower2,
  Gem,
  Gift,
  IdCard,
  Layers,
  Leaf,
  Maximize2,
  Mountain,
  Plus,
  Ruler,
  Scale,
  ShieldCheck,
  X,
} from "lucide-react";
import { BilvaNavbar } from "../bilva-navbar";
import { BilvaFooter } from "../bilva-footer";
import { artwork, productDesigns, questions, sections, story } from "@/data/bilva/product-details";
import { LAKSHMI_SILVER_COIN_DATA } from "@/data/bilva/lakshmi-silver-coin";
import { BilvaLakshmiSilverAuthenticity, type SilverDocCard } from "@/components/bilva/lakshmi-silver/bilva-lakshmi-silver-authenticity";
import { BilvaLakshmiSilverPurchase } from "@/components/bilva/lakshmi-silver/bilva-lakshmi-silver-purchase";
import { BilvaLakshmiSilverReviews } from "@/components/bilva/lakshmi-silver/bilva-lakshmi-silver-reviews";
import { CORPORATE_GIFTING_DATA } from "@/data/bilva/corporate-gifting";
import { FIVE_MUKHI_DATA } from "@/data/bilva/five-mukhi-rudraksha";
import type { CatalogProductCard as Product } from "@/lib/bilva-landing-content";
import type { BilvaFooterCmsPayload, BilvaNavCmsPayload } from "@/lib/bilva-landing-page-props";
import { enquiry, productDesignFamily, stoneWeight } from "@/lib/bilva-product-design";
import { Selection, type SelectionProps } from "./selection";
import { GoldSections } from "./gold-sections";
import { RudrakshaDetails } from "./rudraksha-details";
import { ColourStoneDetails } from "./colour-stone-details";
import s from "@/styles/bilva/product.module.css";

function photos(p: Product) {
  return Array.from(
    new Set(
      [p.imageSrc, ...(p.photos ?? [])].filter(
        (url) => url && url !== "/icon-192.png" && !url.startsWith("https://example.com/"),
      ),
    ),
  );
}

function Hero({ product: p, onZoom }: { product: Product; onZoom: (source: string) => void }) {
  const family = productDesignFamily(p);
  const design = productDesigns[family];
  const scene = artwork(p);
  const baked = scene.endsWith("hero-scene.png");
  const gold = family === "gold";
  const views = photos(p);
  const caption =
    family === "silver"
      ? /lakshmi|bar/i.test(p.title)
        ? p.title
        : "Bilva Silver Collection"
      : family === "corporate"
        ? CORPORATE_GIFTING_DATA.hero.eyebrow
        : family === "coloured" && !/tourmaline/i.test(p.title)
          ? "Coloured Stone Collection"
          : family === "gemstones" && !/blue sapphire/i.test(p.title)
            ? "Gemstone Collection"
            : "";
  return (
    <section className={s["hero"]} aria-label={design.label + " collection"}>
      <Image
        src={scene}
        fill
        alt={baked ? "A legacy, held in gold. Lakshmi gold coin on a stone pedestal." : ""}
        sizes="100vw"
        quality={94}
        priority
      />
      {baked ? (
        <div className={s["rail"]}>
          {["Front", "Back", "Edge"].map((label, i) => (
            <button
              key={label}
              aria-label={label + " view"}
              onClick={() => onZoom("detail-" + i)}
            />
          ))}
        </div>
      ) : (
        <div className={s["caption"]}>
          {gold && (
            <span>
              {p.sku==="BLW-HOME-GC"?"Object no. 005 / The heritage edition":p.sku+" / "+(p.collectionName||"Bilva Gold")}
            </span>
          )}
          {gold && <i />}
          <p>{design.headline}</p>
          {!gold && <i />}
          {caption && <span>{caption}</span>}
          {family === "silver" && <Flower2 />}
        </div>
      )}
      {gold && !baked && (
        <>
          <div className={s["heroTag"]}>
            {[p.title, p.purity && p.purity + " purity"].filter(Boolean).join(" · ")}
          </div>
          <div className={s["rail"]}>
            {[scene, ...views].slice(0, 3).map((url, i) => (
              <button
                key={url + i}
                aria-label={i ? "View product photo " + i : "View presentation"}
                onClick={() => onZoom(url)}
              >
                <Image alt="" src={url} fill sizes="110px" />
              </button>
            ))}
            {views.length === 1 && (
              <button aria-label="View close-up" onClick={() => onZoom("macro")}>
                <Image alt="" src={views[0]!} fill sizes="260px" />
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}

function Facts({ product: p, onZoom }: { product: Product; onZoom: (source: string) => void }) {
  const family = productDesignFamily(p);
  const silver = family === "silver",
    gold = family === "gold",
    rud = family === "rudraksh",
    stones = family === "coloured" || family === "gemstones";
  const description = p.description ?? "";
  const images = photos(p);
  const rows = (
    family === "corporate"
      ? CORPORATE_GIFTING_DATA.signatureSection.features.map((item) => [
          item.title,
          item.description,
        ])
      : rud
        ? [
            [
              "Mukhi (Faces)",
              [p.subtitle, p.title, description].join(" ").match(/(\w+)\s*mukhi/i)?.[1],
            ],
            ["Form", /mala|bracelet|pendant|gift/i.test(p.title) ? p.title : "Single bead"],
            ["Size", description.match(/\d+\s*mm/i)?.[0]],
            ["Details", description],
          ]
        : stones
          ? [
              ["Gemstone", p.title],
              ["Carat weight", stoneWeight(p)],
              [
                "Cut",
                description.match(/oval|round|cushion|pear|octagon|cabochon/i)?.[0] ?? p.shape,
              ],
              ["Form", p.subtitle],
              ["Reference", p.sku],
            ]
          : [
              ["Purity", p.purity],
              ["Weight", p.weightG ? p.weightG + " g" : ""],
              ["Finish", p.finish],
              ...(gold
                ? [["Presentation", "Classic / Gift"]]
                : silver
                  ? [["Gift presentation", "Check available packaging with Bilva."]]
                  : [["Reference", p.sku]]),
            ]
  ).filter((row): row is [string, string] => Boolean(row[1]));
  const icons =
    family === "corporate"
      ? [Gift, IdCard, Layers, CalendarDays]
      : rud
        ? [Leaf, Mountain, Ruler, Layers]
        : [Layers, Scale, Flower2, Gift, ShieldCheck, FileText];
  const iconList = silver || rud || family === "corporate";
  return (
    <section className={s["facts"]}>
      {!gold && (
        <span className={s["label"]}>
          {silver
            ? "Bilva Silver"
            : stones
              ? "Gemstone"
              : rud
                ? "Rudraksha"
                : productDesigns[family].label}
        </span>
      )}
      <h1>{p.title}</h1>
      <p>{story(p)}</p>
      {!iconList && family !== "coloured" && <h2>Specifications</h2>}
      <dl>
        {rows.map(([title, value], i) => {
          const Icon = icons[i] ?? Award;
          return (
            <div key={title}>
              {iconList && <Icon />}
              <dt>{title}</dt>
              <dd>{value}</dd>
            </div>
          );
        })}
      </dl>
      {silver && (
        <details className={s["reference"]}>
          <summary>
            Product reference <Plus size={17} />
          </summary>
          <p>
            {[p.sku, p.design !== "Custom" ? p.design : null, p.hallmark]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </details>
      )}
      {rud && /^(five|5) mukhi/i.test(p.title) && (
        <p className={s["note"]}>{FIVE_MUKHI_DATA.product.note}</p>
      )}
      {images.length > 0 && (
        <div className={s["photos"]}>
          {images.map((image, i) => (
            <button
              key={image}
              onClick={() => onZoom(image)}
              aria-label={i ? "Enlarge photo " + (i + 1) : "Enlarge photo"}
            >
              <Image
                src={image}
                alt={p.imageAlt || p.title}
                fill
                sizes={gold && i === 0 ? "47vw" : "96px"}
              />
              {!i && <Maximize2 />}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

function Documents({ product: p }: { product: Product }) {
  const family = productDesignFamily(p);
  const design = productDesigns[family];
  const docs = p.certificates ?? [];
  const preview = sections[family].documents.slice(docs.length);
  const icons =
    family === "rudraksh"
      ? [Leaf, FileText, BookOpen]
      : [family === "gemstones" || family === "coloured" ? Gem : FileText, ShieldCheck, Award];
  return (
    <section className={s["docs"]} id="documentation">
      <div className={s["documentTitle"]}>
        <h2>{design.docs}</h2>
        <p>
          {docs.length
            ? "Review the documents supporting your purchase."
            : "Ask our team which documents are available for this piece."}
        </p>
      </div>
      <div className={s["cards"]}>
        {[...docs, ...preview.map((name) => ({ name, url: "" }))].map(({ name, url }, index) => {
          const Icon = icons[index] ?? FileText;
          return (
            <a
              key={name + index}
              href={url || enquiry(p, "Please confirm availability of the " + name)}
              target={url ? "_blank" : undefined}
              rel="noopener noreferrer"
            >
              <div>
                <Icon />
                <h3>{name}</h3>
                <i />
                <span>{url ? "View document ↗" : "Enquire ↗"}</span>
              </div>
            </a>
          );
        })}
      </div>
    </section>
  );
}

const SILVER_DOC_ICONS = ["document", "shield", "medal"] as const;

function silverPieceLabel(product: Product) {
  const label = `${product.productType} ${product.title}`;
  if (/\bbar\b/i.test(label)) return "silver bar";
  if (/article/i.test(label)) return "silver article";
  return "silver coin";
}

function silverDocCards(product: Product): SilverDocCard[] {
  const samples = LAKSHMI_SILVER_COIN_DATA.authenticity.cards;
  const used = new Set<string>();
  return samples.map((card, index) => {
    const match = (product.certificates ?? []).find((doc) => {
      if (!doc.url || used.has(doc.url)) return false;
      const name = doc.name.toLowerCase();
      const title = card.title.toLowerCase();
      return title.includes(name) || name.includes(title.split(" ")[0] ?? title);
    });
    if (!match?.url) return card;
    used.add(match.url);
    return {
      id: match.url,
      title: match.name.toUpperCase(),
      detail: "Available for this piece",
      icon: SILVER_DOC_ICONS[index] ?? "document",
      href: match.url,
    };
  });
}

function More({
  product: p,
  related,
  part = "all",
}: {
  product: Product;
  related: Product[];
  part?: "all" | "lead" | "follow";
}) {
  const family = productDesignFamily(p);
  if (family === "gold") return part === "follow" ? null : <GoldSections product={p} related={related} />;
  const design = productDesigns[family];
  const copy = sections[family];
  const lead =
    family === "silver" ? (
      <>
        <BilvaLakshmiSilverAuthenticity
          intro={`Your Bilva ${silverPieceLabel(p)} is accompanied by key documents for assurance and complete transparency.`}
          cards={silverDocCards(p)}
        />
        <BilvaLakshmiSilverReviews />
      </>
    ) : (
      <>
        <Documents product={p} />
        <section className={s["reviews"]}>
          <div>
            <span className={s["label"]}>Customer reviews</span>
            <h2>{copy.reviews}</h2>
          </div>
          <Link href={enquiry(p, "My experience with this piece")}>
            Share your experience <ArrowRight />
          </Link>
        </section>
      </>
    );
  const follow = (
    <>
      <section className={s["related"]}>
        <span className={s["label"]}>Explore more</span>
        <div className={s["row"]}>
          <h2>{related.length ? copy.related : "Explore the collection"}</h2>
          <Link href={design.href}>Explore {design.label.toLowerCase()} →</Link>
        </div>
        <div className={s["grid"]}>
          {related.map((item) => (
            <Link href={item.href} key={item.sku}>
              <div>
                <Image
                  src={item.imageSrc}
                  alt={item.imageAlt}
                  fill
                  sizes="(max-width:680px) 85vw, 33vw"
                />
              </div>
              <h3>
                {item.title}
                <ArrowRight size={22} />
              </h3>
              <p>
                {item.weightG
                  ? [item.purity, item.weightG + " g"].filter(Boolean).join(" · ")
                  : item.subtitle}
              </p>
              {family === "rudraksh" && <u>View Product →</u>}
            </Link>
          ))}
        </div>
      </section>
      <section className={s["faq"]}>
        <div>
          <span className={s["label"]}>FAQ & Support</span>
          <h2>{copy.faq}</h2>
        </div>
        <div>
          {questions(p).map((item) => (
            <details key={item.question}>
              <summary>
                {item.question}
                {family === "silver" ? <ChevronDown /> : <Plus />}
              </summary>
              <p>{item.answer}</p>
            </details>
          ))}
        </div>
      </section>
    </>
  );
  if (part === "lead") return lead;
  if (part === "follow") return follow;
  return (
    <>
      {lead}
      {follow}
    </>
  );
}

export function BilvaProductDetails({
  related,
  nav,
  footer,
  ...props
}: SelectionProps & {
  related: Product[];
  nav?: BilvaNavCmsPayload | null;
  footer?: BilvaFooterCmsPayload | null;
}) {
  const { product } = props;
  const family = productDesignFamily(product);
  const silverTrade =
    family === "silver" && !/article/i.test(`${product.productType ?? ""} ${product.title}`);
  const [image, setImage] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  function zoom(source: string) {
    setImage(source);
    dialog.current?.showModal();
  }
  if (family === "rudraksh" || family === "coloured") {
    const Details=family==="coloured"?ColourStoneDetails:RudrakshaDetails;
    return (
      <main className="bilva-page" data-family={family}>
        <BilvaNavbar data={nav ?? undefined} />
        <Details product={product} alternatives={props.alternatives} />
        <BilvaFooter data={footer ?? undefined} showPreFooterCta={family !== "rudraksh"} />
      </main>
    );
  }
  return (
    <main className={`bilva-page ${s["store"]}`} data-family={family}>
      <BilvaNavbar data={nav ?? undefined} />
      <div className={`bilva-frame ${s["page"]}`}>
        <Hero product={product} onZoom={zoom} />
        {silverTrade ? null : (
          <div className={`bilva-shell ${s["split"]}`}>
            <Facts product={product} onZoom={zoom} />
            <Selection {...props} />
          </div>
        )}
        {family === "silver" ? null : <More product={product} related={related} />}
        <dialog
          className={s["zoom"]}
          ref={dialog}
          aria-label={product.title}
          onClick={() => dialog.current?.close()}
        >
          {image === "macro" ? (
            <div className={s["macro"]}>
              <Image src={photos(product)[0]!} alt={product.title} fill sizes="140vw" />
            </div>
          ) : image.startsWith("detail-") ? (
            <div className={s["detail"]} data-view={image} />
          ) : (
            image && (
              <Image
                src={image}
                alt={product.title}
                fill
                sizes="100vw"
                className="object-contain"
              />
            )
          )}
          <button aria-label="Close photo">
            <X />
          </button>
        </dialog>
      </div>
      {silverTrade ? (
        <div className="bilva-frame bg-[#F4F0E6]">
          <div className="bilva-shell">
            <BilvaLakshmiSilverPurchase
              embedded
              catalog={product}
              weights={props.weights}
              ratePerGram={props.ratePerGram}
            />
          </div>
        </div>
      ) : null}
      {family === "silver" ? (
        <>
          <More product={product} related={related} part="lead" />
          <div className={`bilva-frame ${s["page"]}`}>
            <More product={product} related={related} part="follow" />
          </div>
        </>
      ) : null}
      <BilvaFooter data={footer ?? undefined} showPreFooterCta={family !== "gold"} />
    </main>
  );
}
