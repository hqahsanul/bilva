"use client";

import { useEffect, useId, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ChevronRight,
  Clock,
  CreditCard,
  Headset,
  Info,
  Loader2,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { BILVA_SITE_SHELL_CLASS } from "@/lib/bilva-site-shell";
import { CHECKOUT_CONFIRMED_PATH } from "@/lib/bilva-collection-routes";
import { PAYMENT_PENDING_DATA } from "@/data/bilva/payment-pending";
import {
  BilvaInsuredBanner,
  BilvaPaymentUnsuccessfulCard,
} from "@/components/bilva/use-cases/bilva-use-case-states";
import { USE_CASE_PAYMENT_PENDING_CARD } from "@/data/bilva/use-cases";
import {
  CHECKOUT_RATE_NOTICE_KEY,
  formatInr,
  readLastOrderSnapshot,
} from "@/lib/bilva-account-commerce";
import styles from "./bilva-payment-pending-page.module.css";

export function BilvaPaymentPendingPage() {
  const {
    heading,
    subtitle,
    statusCard,
    troubleCard,
    orderSummary,
    notice,
    leafDecor,
  } = PAYMENT_PENDING_DATA;

  const router = useRouter();
  const searchParams = useSearchParams();
  const failedFromUrl = searchParams.get("status") === "failed";
  const placedOrderId = searchParams.get("order");
  const [rateNotice, setRateNotice] = useState<string | null>(null);
  const [lastTotal, setLastTotal] = useState<string | null>(null);
  const [lastItems, setLastItems] = useState<
    Array<{ id: string; title: string; meta: string; price: string; image: string; alt: string }>
  >([]);
  useEffect(() => {
    const notice = sessionStorage.getItem(CHECKOUT_RATE_NOTICE_KEY);
    if (notice) setRateNotice(notice);
    const snapshot = readLastOrderSnapshot();
    if (snapshot) {
      setLastTotal(snapshot.totalLabel);
      setLastItems(
        snapshot.items.map((item) => ({
          id: item.id,
          title: item.title,
          meta: `${item.subtitle} · Qty ${item.quantity}`,
          price: formatInr(item.lineTotal),
          image: item.image,
          alt: item.alt,
        })),
      );
    }
  }, []);
  const headingId = useId();
  const [isRechecking, setIsRechecking] = useState(false);
  const [hasRechecked, setHasRechecked] = useState(false);
  const [showFailed, setShowFailed] = useState(failedFromUrl);

  useEffect(() => {
    setShowFailed(failedFromUrl);
  }, [failedFromUrl]);

  const confirmedHref = placedOrderId
    ? `${CHECKOUT_CONFIRMED_PATH}?order=${encodeURIComponent(placedOrderId)}`
    : CHECKOUT_CONFIRMED_PATH;

  const handleCheckAgain = () => {
    if (isRechecking) return;
    if (showFailed) {
      router.replace(
        placedOrderId
          ? `/checkout/payment-pending?order=${encodeURIComponent(placedOrderId)}`
          : "/checkout/payment-pending",
      );
      setShowFailed(false);
      return;
    }
    setIsRechecking(true);
    window.setTimeout(() => {
      setIsRechecking(false);
      setHasRechecked(true);
      router.push(confirmedHref);
    }, 900);
  };

  return (
    <section className={styles["page"]} aria-labelledby={headingId}>
      {/* Decorative Bilva leaf accents */}
      <div className={styles["leafLeft"]} aria-hidden="true">
        <Image
          src={leafDecor.imageSrc}
          alt=""
          fill
          sizes="160px"
          className="object-contain"
        />
      </div>
      <div className={styles["leafRight"]} aria-hidden="true">
        <Image
          src={leafDecor.imageSrc}
          alt=""
          fill
          sizes="144px"
          className="object-contain"
        />
      </div>

      <div className={`${BILVA_SITE_SHELL_CLASS} ${styles["inner"]}`}>
        {/* Heading */}
        <header className={styles["title"]}>
          <h1 id={headingId} className={styles["heading"]}>
            {heading}
          </h1>
          {placedOrderId ? (
            <p className={styles["subtitle"]}>Order {placedOrderId} is saved against your account.</p>
          ) : null}
          {rateNotice ? <p className={styles["subtitle"]}>{rateNotice}</p> : null}
          <p className={styles["subtitle"]}>{subtitle}</p>
          <div className={styles["rule"]} aria-hidden="true" />
        </header>

        {/* Status + Troubleshooting grid */}
        <div className={styles["topGrid"]}>
          {showFailed ? (
            <div className="lg:col-span-2">
              <BilvaPaymentUnsuccessfulCard onCheckStatus={handleCheckAgain} />
            </div>
          ) : (
          <>
          <div className={`${styles["card"]} ${styles["statusCard"]}`}>
            <div className={styles["clockBadge"]} aria-hidden="true">
              <Clock size={26} strokeWidth={1.6} />
            </div>
            <h2 className={styles["statusTitle"]}>{USE_CASE_PAYMENT_PENDING_CARD.title}</h2>
            <div
              className={styles["bar"]}
              role="progressbar"
              aria-label={statusCard.progressbarLabel}
              aria-valuetext={
                isRechecking
                  ? statusCard.recheckingSubtitle
                  : statusCard.subtitle
              }
            >
              <span className={styles["barFill"]} />
            </div>
            <p className={styles["statusSub"]}>
              {isRechecking
                ? statusCard.recheckingSubtitle
                : USE_CASE_PAYMENT_PENDING_CARD.subtitle}
            </p>
            <span className={styles["statusPill"]}>
              <Loader2
                size={14}
                strokeWidth={2}
                className={styles["spinIcon"]}
                aria-hidden="true"
              />
              {USE_CASE_PAYMENT_PENDING_CARD.status}
            </span>
            {hasRechecked ? (
              <p
                className={styles["recheckNote"]}
                role="status"
                aria-live="polite"
              >
                {statusCard.recheckResultNote}
              </p>
            ) : null}
          </div>

          <div className={`${styles["card"]} ${styles["troubleCard"]}`}>
            <h3 className={styles["troubleTitle"]}>{troubleCard.title}</h3>
            <button
              type="button"
              onClick={handleCheckAgain}
              disabled={isRechecking}
              className={`${styles["actionBtn"]} ${styles["actionBtnPrimary"]}`}
            >
              <RefreshCw size={17} strokeWidth={1.8} aria-hidden="true" />
              <span>
                {isRechecking
                  ? troubleCard.checkingLabel
                  : USE_CASE_PAYMENT_PENDING_CARD.checkStatus}
              </span>
              <ChevronRight
                size={16}
                strokeWidth={1.8}
                className={styles["actionChevron"]}
                aria-hidden="true"
              />
            </button>

            <Link
              href={troubleCard.tryAnotherHref}
              className={styles["actionBtn"]}
            >
              <CreditCard size={17} strokeWidth={1.7} aria-hidden="true" />
              <span>{troubleCard.tryAnotherLabel}</span>
              <ChevronRight
                size={16}
                strokeWidth={1.8}
                className={styles["actionChevron"]}
                aria-hidden="true"
              />
            </Link>

            <Link
              href={USE_CASE_PAYMENT_PENDING_CARD.contactSupportHref}
              className={styles["actionBtn"]}
            >
              <Headset size={17} strokeWidth={1.7} aria-hidden="true" />
              <span>{USE_CASE_PAYMENT_PENDING_CARD.contactSupport}</span>
              <ChevronRight
                size={16}
                strokeWidth={1.8}
                className={styles["actionChevron"]}
                aria-hidden="true"
              />
            </Link>
          </div>
          </>
          )}
        </div>

        {/* Order summary card */}
        <section
          className={`${styles["card"]} ${styles["orderCard"]}`}
          aria-label="Saved order summary"
        >
          <div className={styles["refBar"]}>
            <span>{orderSummary.referenceLabel}</span>
            <span className={styles["refSep"]} aria-hidden="true" />
            <strong className={styles["refCode"]}>
              {placedOrderId || orderSummary.referenceValue}
            </strong>
          </div>

          {(lastItems.length
            ? lastItems.map((item) => ({
                id: item.id,
                title: item.title,
                imageSrc: item.image,
                imageAlt: item.alt,
                priceFormatted: item.price,
              }))
            : orderSummary.items
          ).map((item) => (
            <div key={item.id} className={styles["itemLine"]}>
              <div className={styles["thumbWrap"]}>
                <Image
                  src={item.imageSrc}
                  alt={item.imageAlt}
                  fill
                  sizes="50px"
                  className="object-cover"
                />
              </div>
              <span className={styles["itemName"]}>{item.title}</span>
              <span className={styles["itemAmt"]}>{item.priceFormatted}</span>
            </div>
          ))}

          <div className={styles["orderFoot"]}>
            <div className={styles["insured"]}>
              <ShieldCheck
                size={17}
                strokeWidth={1.8}
                className="shrink-0 text-[#2c6a3e]"
                aria-hidden="true"
              />
              <span>{orderSummary.insuredNote}</span>
            </div>
            <div className={styles["totalBox"]}>
              <span className={styles["totalLabel"]}>
                {orderSummary.totalLabel}
              </span>
              <span className={styles["totalSep"]} aria-hidden="true" />
              <strong className={styles["totalAmt"]}>
                {lastTotal || orderSummary.totalFormatted}
              </strong>
            </div>
          </div>
          <div className={styles["orderTail"]} aria-hidden="true" />
        </section>

        {/* Bottom notice */}
        <div className={styles["notice"]} role="note">
          <Info size={17} strokeWidth={1.8} className="shrink-0" aria-hidden="true" />
          <span>{notice}</span>
        </div>

        <div className="mt-4">
          <BilvaInsuredBanner />
        </div>
      </div>
    </section>
  );
}
