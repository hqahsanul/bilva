"use client";

import { useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Landmark,
  Lock,
  MapPin,
  Pencil,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { BILVA_SITE_SHELL_CLASS } from "@/lib/bilva-site-shell";
import {
  BAG_PATH,
  CHECKOUT_DELIVERY_PATH,
  CHECKOUT_PAYMENT_PENDING_PATH,
} from "@/lib/bilva-collection-routes";
import { loginRedirectPath } from "@/lib/bilva-auth-routes";
import { getCustomerSession } from "@/lib/bilva-customer-session";
import { useBilvaBag } from "@/lib/bilva-bag-store";
import {
  quoteBag,
  type Quote,
  PAN_REQUIRED_ABOVE,
  clearCheckoutIdempotencyKey,
  formatInr,
  isAccountSku,
  placeAccountOrder,
  readCheckoutAddress,
  readGiftNote,
  readOfferCode,
  type AddressDraft,
} from "@/lib/bilva-account-commerce";
import { BilvaPanReviewBlock } from "@/components/bilva/use-cases/bilva-use-case-states";
import { isValidPan } from "@/data/bilva/use-cases";
import { CHECKOUT_REVIEW_DATA, type CheckoutPaymentMethod } from "@/data/bilva/checkout-review";
import styles from "./bilva-checkout-review-page.module.css";

function PaymentMethodIcon({ id }: { id: CheckoutPaymentMethod["id"] }) {
  switch (id) {
    case "upi":
      return <Smartphone size={18} strokeWidth={1.7} />;
    case "netbanking":
      return <Landmark size={18} strokeWidth={1.7} />;
    case "card":
      return <CreditCard size={18} strokeWidth={1.7} />;
  }
}

export function BilvaCheckoutReviewPage() {
  const {
    steps,
    heading,
    subtitle,
    verifiedBadge,
    deliveryAddress,
    paymentMethods,
    termsPrefix,
    termsLinkLabel,
    termsHref,
    termsRequiredError,
    summary,
  } = CHECKOUT_REVIEW_DATA;

  const router = useRouter();
  const bag = useBilvaBag();
  const headingId = useId();
  const termsId = useId();
  const termsErrorId = useId();
  const termsInputRef = useRef<HTMLInputElement>(null);

  const [address, setAddress] = useState<AddressDraft | null>(null);
  const [selectedMethod, setSelectedMethod] = useState<CheckoutPaymentMethod["id"]>("upi");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [showTermsError, setShowTermsError] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [offerCode] = useState(readOfferCode);
  const [giftNote] = useState(readGiftNote);
  const [pan, setPan] = useState("");
  const [panError, setPanError] = useState<string | null>(null);
  const [panMasked, setPanMasked] = useState(true);
  const needsPan = (quote?.total ?? 0) >= PAN_REQUIRED_ABOVE;
  useEffect(() => {
    let active = true;
    setQuote(null);
    if (bag.ready && bag.items.length)
      void quoteBag(bag.items, offerCode || undefined, giftNote?.price)
        .then((q) => {
          if (active) {
            setQuote(q);
            setOrderError(null);
          }
        })
        .catch((err) => {
          if (active) setOrderError(err.message);
        });
    return () => {
      active = false;
    };
  }, [bag.items, bag.ready, refresh, offerCode, giftNote]);
  const bagTotal = quote?.total ?? 0;
  const bagCount = bag.count;
  const payButtonLabel = quote ? "Place order · " + formatInr(bagTotal) : "Reviewing price…";

  useEffect(() => {
    if (!getCustomerSession()) {
      router.replace(loginRedirectPath("/checkout/review"));
      return;
    }
    const saved = readCheckoutAddress();
    if (!saved) {
      router.replace(CHECKOUT_DELIVERY_PATH);
      return;
    }
    setAddress(saved);
  }, [router]);

  useEffect(() => {
    if (!bag.ready) return;
    if (!bag.items.length && !isSubmitting) router.replace(BAG_PATH);
  }, [bag.ready, bag.items.length, router, isSubmitting]);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!quote || isSubmitting) return;
    if (!termsAccepted) {
      setShowTermsError(true);
      termsInputRef.current?.focus();
      return;
    }
    if (needsPan && !isValidPan(pan)) {
      setPanError("Please enter a valid PAN.");
      return;
    }
    setShowTermsError(false);
    if (!getCustomerSession()) {
      router.push(loginRedirectPath("/checkout/review"));
      return;
    }
    const shipping = address || readCheckoutAddress();
    if (!shipping) {
      setOrderError("Add a delivery address before placing the order.");
      return;
    }
    if (!bag.items.some((item) => isAccountSku(item.id))) {
      setOrderError(
        "Your bag only has sample pieces. Open a catalog product (with a live SKU) and add it before placing the order.",
      );
      return;
    }
    setOrderError(null);
    setIsSubmitting(true);
    void placeAccountOrder({
      quote,
      address: shipping,
      paymentMethod: selectedMethod,
      couponCode: offerCode || undefined,
      pan: needsPan ? pan : undefined,
      packaging: giftNote?.price,
      customerNote: giftNote
        ? `Gift presentation: ${giftNote.presentation}${giftNote.message ? `\n${giftNote.message}` : ""}`
        : undefined,
    })
      .then((order) => {
        clearCheckoutIdempotencyKey();
        bag.clear();
        router.push(`${CHECKOUT_PAYMENT_PENDING_PATH}?order=${encodeURIComponent(order.orderId)}`);
      })
      .catch((err: unknown) => {
        setOrderError(err instanceof Error ? err.message : "The order could not be placed.");
        setIsSubmitting(false);
      });
  };

  return (
    <section className={styles["page"]} aria-labelledby={headingId}>
      <div className={BILVA_SITE_SHELL_CLASS}>
        {/* Checkout progress stepper */}
        <nav className={styles["steps"]} aria-label="Checkout progress">
          {steps.map((step, index) => {
            const isActive = step.state === "done" || step.state === "current";
            const isLast = index === steps.length - 1;
            return (
              <div key={step.id} className="contents">
                <div
                  className={styles["step"]}
                  aria-current={step.state === "current" ? "step" : undefined}
                >
                  <span
                    className={`${styles["dot"]} ${isActive ? styles["dotActive"] : ""}`}
                    aria-hidden="true"
                  >
                    {step.state === "done" ? <Check size={14} strokeWidth={2.6} /> : step.number}
                  </span>
                  <div>
                    <span className={styles["stepTitle"]}>{step.label}</span>
                    <small className={styles["stepSub"]}>{step.statusText}</small>
                  </div>
                </div>
                {!isLast && (
                  <span
                    className={`${styles["stepLine"]} ${
                      step.state === "current" ? styles["stepLineFaint"] : ""
                    }`}
                    aria-hidden="true"
                  />
                )}
              </div>
            );
          })}
        </nav>

        <div className={styles["grid"]}>
          {/* Left column: order review and payment selection */}
          <form onSubmit={handleSubmit} aria-labelledby={headingId} noValidate>
            <h1 id={headingId} className={styles["heading"]}>
              {heading}
            </h1>
            <p className={styles["sub"]}>{subtitle}</p>

            <div className={styles["verifiedWrap"]}>
              <span className={styles["pill"]}>
                <CheckCircle2 size={15} strokeWidth={2} aria-hidden="true" />
                {verifiedBadge}
              </span>
            </div>

            {/* Delivery address */}
            <section
              className={`${styles["card"]} ${styles["deliver"]}`}
              aria-label="Delivery address"
            >
              <span className={styles["pin"]} aria-hidden="true">
                <MapPin size={18} strokeWidth={1.8} />
              </span>
              <span className={styles["deliverLabel"]}>{deliveryAddress.label}</span>
              <span className={styles["sepVertical"]} aria-hidden="true" />
              <div className={styles["who"]}>
                <strong className={styles["whoName"]}>
                  {address?.fullName || deliveryAddress.recipient}
                </strong>
                {address?.shippingAddress || deliveryAddress.cityPin}
                <br />
                {address?.phone || deliveryAddress.phone}
              </div>
              <Link href={CHECKOUT_DELIVERY_PATH} className={styles["editLink"]}>
                <Pencil size={14} strokeWidth={1.8} aria-hidden="true" />
                {deliveryAddress.editLabel}
              </Link>
            </section>

            {/* Items */}
            <section
              className={`${styles["card"]} ${styles["itemsCard"]}`}
              aria-label="Order items"
            >
              {bag.items.map((item) => (
                <div key={item.id} className={styles["itemRow"]}>
                  <div className={styles["thumbWrap"]}>
                    <Image
                      src={item.image}
                      alt={item.alt}
                      fill
                      sizes="104px"
                      className="object-cover"
                    />
                  </div>
                  <div className={styles["itemInfo"]}>
                    <strong className={styles["itemTitle"]}>{item.title}</strong>
                    <span className={styles["itemMeta"]}>
                      {item.subtitle}
                      <em className={styles["itemDivider"]}>|</em>
                      {`Qty: ${item.quantity}`}
                    </span>
                  </div>
                  <div className={styles["itemPrice"]}>
                    {quote
                      ? formatInr(quote.lines.find((line) => line.sku === item.id)?.lineTotal ?? 0)
                      : "…"}
                  </div>
                </div>
              ))}
            </section>

            {quote?.paymentMode === "simulation" && (
              <fieldset className={styles["pmFieldset"]}>
                <legend className={styles["pmLegend"]}>Test payment method</legend>
                <div className={`${styles["card"]} ${styles["methods"]}`}>
                  {paymentMethods.map((method) => {
                    const isSelected = selectedMethod === method.id;
                    return (
                      <label
                        key={method.id}
                        className={`${styles["methodRow"]} ${
                          isSelected ? styles["methodRowSelected"] : ""
                        }`}
                      >
                        <input
                          type="radio"
                          name="paymentMethod"
                          value={method.id}
                          checked={isSelected}
                          onChange={() => setSelectedMethod(method.id)}
                          className={styles["radioInput"]}
                        />
                        <span className={styles["methodIcon"]} aria-hidden="true">
                          <PaymentMethodIcon id={method.id} />
                        </span>
                        <div>
                          <span className={styles["methodTitle"]}>{method.label}</span>
                          <span className={styles["methodDesc"]}>Test only · No charge</span>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            )}

            {needsPan ? (
              <div className="mb-4">
                <BilvaPanReviewBlock
                  panValue={pan}
                  error={panError}
                  showMasked={panMasked}
                  onToggleMasked={() => setPanMasked((v) => !v)}
                  onChange={(value) => {
                    setPan(value);
                    if (panError) setPanError(null);
                  }}
                  onContinue={() => {
                    if (!isValidPan(pan)) setPanError("Please enter a valid PAN.");
                    else setPanError(null);
                  }}
                />
              </div>
            ) : null}

            <div className={styles["secureNote"]}>
              <Lock size={12} strokeWidth={2} aria-hidden="true" />
              <span>
                {!quote
                  ? "Waiting for the store quote."
                  : quote.paymentMode === "simulation"
                    ? "Test payment only. No money will move."
                    : "Payment will be confirmed manually by the store."}
              </span>
            </div>

            <label htmlFor={termsId} className={styles["termsLabel"]}>
              <input
                ref={termsInputRef}
                id={termsId}
                type="checkbox"
                name="termsAccepted"
                checked={termsAccepted}
                aria-invalid={showTermsError || undefined}
                aria-describedby={showTermsError ? termsErrorId : undefined}
                onChange={(e) => {
                  setTermsAccepted(e.target.checked);
                  if (e.target.checked) setShowTermsError(false);
                }}
                className={styles["checkboxInput"]}
                required
              />
              <span>
                {termsPrefix}{" "}
                <Link href={termsHref} className={styles["termsLink"]}>
                  {termsLinkLabel}
                </Link>
                .
              </span>
            </label>

            {showTermsError ? (
              <p id={termsErrorId} className={styles["termsError"]} role="alert" aria-live="polite">
                {termsRequiredError}
              </p>
            ) : null}

            {orderError ? (
              <p className={styles["termsError"]} role="alert">
                {orderError}{" "}
                <button type="button" onClick={() => setRefresh((v) => v + 1)}>
                  Refresh price
                </button>
              </p>
            ) : null}

            <button type="submit" disabled={isSubmitting || !quote} className={styles["payBtn"]}>
              {payButtonLabel}
            </button>
            <p className={styles["redirNote"]}>
              {quote?.rateSource === "dummy"
                ? "Simulated metal rates · Price locked for 30 minutes after you place the order."
                : "Review the current price before placing your order."}
            </p>
          </form>

          {/* Right column: Final price review */}
          <aside className={styles["aside"]} aria-label="Final price review">
            <div className={styles["panel"]}>
              <div className={styles["panelBody"]}>
                <h2 className={styles["panelTitle"]}>{summary.title}</h2>

                <div className={styles["summaryRow"]}>
                  <span className={styles["summaryLabelWrap"]}>
                    <span>{`Items (${bagCount})`}</span>
                  </span>
                  <span className={styles["summaryValue"]}>
                    {quote ? formatInr(bagTotal) : "…"}
                  </span>
                </div>
                <div className={styles["summaryRow"]}>
                  <span className={styles["summaryLabelWrap"]}>
                    <span>Delivery</span>
                  </span>
                  <span className={styles["summaryValue"]}>Included</span>
                </div>
                <div className={styles["summaryRow"]}>
                  <span className={styles["summaryLabelWrap"]}>
                    <span>Taxes</span>
                  </span>
                  <span className={styles["summaryMutedValue"]}>Included in price</span>
                </div>
                <div className={styles["summaryRow"]}>
                  <span className={styles["summaryLabelWrap"]}>
                    <ShieldCheck
                      size={17}
                      strokeWidth={1.9}
                      className="shrink-0 text-[#17402b]"
                      aria-hidden="true"
                    />
                    <span>Delivery insurance</span>
                  </span>
                  <span className={styles["summaryValue"]}>Included where applicable</span>
                </div>

                <div className={styles["totalRow"]}>
                  <span className={styles["totalLabel"]}>{summary.totalLabel}</span>
                  <span className={styles["totalAmount"]}>{quote ? formatInr(bagTotal) : "…"}</span>
                </div>

                <p className={styles["panelNote"]}>
                  Final amount is confirmed at place-order using the current metal rate.
                </p>

                <div className={styles["confirmedCard"]}>
                  <Clock size={28} strokeWidth={1.7} className="shrink-0" aria-hidden="true" />
                  <div>
                    <strong className={styles["confirmedTitle"]}>
                      {quote ? "Current quote" : "Checking rates"}
                    </strong>
                    <span className={styles["confirmedSub"]}>
                      Includes applicable charges and tax.
                    </span>
                  </div>
                </div>
              </div>

              <div className={styles["insuranceFooter"]}>
                <ShieldCheck size={28} strokeWidth={1.7} className="shrink-0" aria-hidden="true" />
                <span className={styles["insuranceSep"]} aria-hidden="true" />
                <span>{summary.insuranceFooter}</span>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}
