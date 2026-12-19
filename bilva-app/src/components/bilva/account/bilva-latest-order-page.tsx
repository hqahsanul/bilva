"use client";

import { useEffect, useId, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  ChevronRight,
  FileText,
  Headset,
  Heart,
  MapPin,
  MessageSquare,
  Package,
  Settings,
} from "lucide-react";
import { BILVA_SITE_SHELL_CLASS } from "@/lib/bilva-site-shell";
import { LATEST_ORDER_DATA } from "@/data/bilva/latest-order";
import { fetchCustomerOrders, type CustomerOrder } from "@/lib/bilva-customer-session";
import { listAccountInvoices, type AccountInvoice } from "@/lib/bilva-account-commerce";
import { useCustomerSession } from "@/lib/bilva-customer-session-context";
import styles from "./bilva-latest-order-page.module.css";

function HelpIcon({ id }: { id: string }) {
  return id === "contact" ? (
    <MessageSquare size={18} strokeWidth={1.6} aria-hidden="true" />
  ) : (
    <Package size={18} strokeWidth={1.6} aria-hidden="true" />
  );
}

function BottomCardIcon({ id }: { id: string }) {
  switch (id) {
    case "addresses":
      return <MapPin size={26} strokeWidth={1.5} aria-hidden="true" />;
    case "wishlist":
      return <Heart size={26} strokeWidth={1.5} aria-hidden="true" />;
    default:
      return <Settings size={26} strokeWidth={1.5} aria-hidden="true" />;
  }
}

export function BilvaLatestOrderPage() {
  const {
    navPills,
    heading,
    subtitle,
    leafImageSrc,
    latestOrder,
    documents,
    help,
    bottomCards,
  } = LATEST_ORDER_DATA;

  const headingId = useId();
  const { user } = useCustomerSession();
  const [orders, setOrders] = useState<CustomerOrder[] | null>(null);
  const [invoices, setInvoices] = useState<AccountInvoice[]>([]);
  const [activePill, setActivePill] = useState<string>("overview");

  useEffect(() => {
    let cancelled = false;
    void fetchCustomerOrders().then((next) => {
      if (!cancelled) setOrders(next);
    });
    if (user) {
      void listAccountInvoices()
        .then((res) => {
          if (!cancelled) setInvoices(res.items);
        })
        .catch(() => {
          if (!cancelled) setInvoices([]);
        });
    }
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  const latest = orders?.[0];

  return (
    <section className={styles["page"]} aria-labelledby={headingId}>
      <div className={BILVA_SITE_SHELL_CLASS}>
        {/* Top pill navigation */}
        <nav className={styles["pillNav"]} aria-label="My Bilva sections">
          {navPills.map((pill) => {
            const isActive = activePill === pill.id;
            return (
              <Link
                key={pill.id}
                href={pill.href}
                onClick={() => setActivePill(pill.id)}
                className={`${styles["pillLink"]} ${
                  isActive ? styles["pillLinkActive"] : ""
                }`}
                aria-current={isActive ? "page" : undefined}
              >
                {pill.label}
              </Link>
            );
          })}
        </nav>

        {/* Page heading + decorative leaf */}
        <header className={styles["head"]}>
          <div className={styles["leafDecor"]} aria-hidden="true">
            <Image
              src={leafImageSrc}
              alt=""
              fill
              sizes="184px"
              className="object-contain"
            />
          </div>
          <h1 id={headingId} className={styles["heading"]}>
            {heading}
          </h1>
          <p className={styles["subtitle"]}>{subtitle}</p>
        </header>

        {/* Main 2-column dashboard grid */}
        <div className={styles["grid"]}>
          {/* Left column: Latest order */}
          <section
            id="latest-order"
            className={`${styles["card"]} ${styles["orderCard"]}`}
            aria-label={latestOrder.title}
          >
            <h2 className={styles["orderTitle"]}>{latestOrder.title}</h2>
            {orders == null ? (
              <p className={styles["subtitle"]}>Loading your latest order…</p>
            ) : !latest ? (
              <p className={styles["subtitle"]}>You have no orders yet. A purchase will show up here after checkout.</p>
            ) : (
              <div className="mt-4">
                <p className="font-serif text-[22px] text-[#1A2723]">
                  {latest.orderId} · {latest.totalLabel}
                </p>
                <p className={styles["subtitle"]}>
                  {latest.date} · {latest.fulfilmentStatus} · {latest.paymentStatus}
                </p>
                <ul className="mt-3 flex flex-col gap-2">
                  {latest.items.map((item) => (
                    <li key={item.sku} className={styles["subtitle"]}>
                      {item.name}
                      {item.subtitle ? ` · ${item.subtitle}` : ""} · Qty {item.qty} · {item.lineTotalLabel}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* Right column: Documents & Help */}
          <aside className={styles["side"]}>
            <section
              id="documents"
              className={`${styles["card"]} ${styles["docsCard"]}`}
              aria-label={documents.title}
            >
              <div className={styles["cardHeader"]}>
                <FileText size={25} strokeWidth={1.5} aria-hidden="true" />
                <h3 className={styles["cardHeaderTitle"]}>{documents.title}</h3>
              </div>

              <p className={styles["subtitle"]}>Certificates and invoices appear here after a purchase.</p>
              {invoices.length > 0 ? (
                <ul className="mt-3 flex flex-col gap-2">
                  {invoices.map((invoice) => (
                    <li key={invoice.id} className={styles["subtitle"]}>
                      {invoice.invoiceNumber} ·{" "}
                      <Link href={`/invoices/${invoice.orderId}`}>{invoice.orderId}</Link> · {invoice.total} · GST{" "}
                      {invoice.gst} · {invoice.status}
                    </li>
                  ))}
                </ul>
              ) : null}

              <Link href={documents.ctaHref} className={styles["libraryLink"]}>
                <span>{documents.ctaLabel}</span>
                <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
              </Link>
            </section>

            <section
              id="need-help"
              className={`${styles["card"]} ${styles["helpCard"]}`}
              aria-label={help.title}
            >
              <div className={styles["cardHeader"]}>
                <Headset size={25} strokeWidth={1.5} aria-hidden="true" />
                <h3 className={styles["cardHeaderTitle"]}>{help.title}</h3>
              </div>
              <p className={styles["helpDesc"]}>{help.description}</p>

              {help.links.map((item) => (
                <Link
                  key={item.id}
                  href={item.href}
                  className={styles["helpRow"]}
                >
                  <HelpIcon id={item.id} />
                  <span>{item.label}</span>
                  <ChevronRight
                    size={17}
                    strokeWidth={1.8}
                    className={styles["chevron"]}
                    aria-hidden="true"
                  />
                </Link>
              ))}
            </section>
          </aside>
        </div>

        {/* Bottom quick-link cards */}
        <div id="quick-links" className={styles["bottomGrid"]}>
          {bottomCards.map((card) => (
            <Link
              key={card.id}
              href={card.href}
              className={styles["bottomLink"]}
            >
              <BottomCardIcon id={card.id} />
              <div>
                <strong className={styles["bottomTitle"]}>{card.title}</strong>
                <small className={styles["bottomSub"]}>{card.subtitle}</small>
              </div>
              <ChevronRight
                size={18}
                strokeWidth={1.8}
                className={styles["chevron"]}
                aria-hidden="true"
              />
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
