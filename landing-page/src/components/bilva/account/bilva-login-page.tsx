"use client";

import { useId, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { BILVA_SITE_SHELL_CLASS } from "@/lib/bilva-site-shell";
import { startCustomerOtp, verifyCustomerOtp } from "@/lib/bilva-customer-session";
import { LOGIN_DATA } from "@/data/bilva/login";
import styles from "./bilva-login-page.module.css";

type Step = "mobile" | "otp";

export function BilvaLoginPage() {
  const { hero, card } = LOGIN_DATA;

  const router = useRouter();
  const cardHeadingId = useId();
  const inputId = useId();
  const errorId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<Step>("mobile");
  const [mobileValue, setMobileValue] = useState("");
  const [codeValue, setCodeValue] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const isMobileStep = step === "mobile";

  const focusInput = () => window.setTimeout(() => inputRef.current?.focus(), 0);

  const goBackToMobile = () => {
    setStep("mobile");
    setCodeValue("");
    setErrorMessage("");
    focusInput();
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;

    if (isMobileStep) {
      const digits = mobileValue.replace(/\D/g, "");
      if (digits.length < 10) {
        setErrorMessage(card.mobileError);
        inputRef.current?.focus();
        return;
      }
      setSubmitting(true);
      setErrorMessage("");
      try {
        await startCustomerOtp(digits.slice(-10));
        setStep("otp");
        setCodeValue("");
        focusInput();
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : card.mobileError);
        inputRef.current?.focus();
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const code = codeValue.replace(/\D/g, "");
    if (code.length !== 6) {
      setErrorMessage(card.otpError);
      inputRef.current?.focus();
      return;
    }
    setSubmitting(true);
    setErrorMessage("");
    try {
      await verifyCustomerOtp(mobileValue.replace(/\D/g, "").slice(-10), code);
      router.push(card.successRedirectHref);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : card.otpError);
      setCodeValue("");
      inputRef.current?.focus();
      setSubmitting(false);
    }
  };

  return (
    <section className={styles["page"]} aria-labelledby={cardHeadingId}>
      <div className={BILVA_SITE_SHELL_CLASS}>
        <div className={styles["split"]}>
          {/* Left hero panel */}
          <div className={styles["hero"]}>
            <div className={styles["heroImgWrap"]} aria-hidden="true">
              <Image
                src={hero.imageSrc}
                alt={hero.imageAlt}
                fill
                priority
                sizes="(max-width: 900px) 100vw, 47vw"
                className="object-cover"
              />
            </div>
            <div className={styles["heroScrim"]} aria-hidden="true" />
            <div className={styles["heroContent"]}>
              <h2 className={styles["heroTitle"]}>{hero.heading}</h2>
              <div className={styles["heroRule"]} aria-hidden="true" />
              <p className={styles["heroSub"]}>{hero.subtitle}</p>
            </div>
          </div>

          {/* Right sign-in panel */}
          <div className={styles["panel"]}>
            <div className={styles["card"]}>
              <h1 id={cardHeadingId} className={styles["cardTitle"]}>
                {card.heading}
              </h1>
              <div className={styles["cardRule"]} aria-hidden="true" />
              <p className={styles["sub"]}>{isMobileStep ? card.subtitle : card.otpSubtitle}</p>

              <form onSubmit={handleSubmit} aria-labelledby={cardHeadingId} noValidate>
                <label htmlFor={inputId} className={styles["label"]}>
                  {isMobileStep ? card.mobileLabel : card.otpLabel}
                </label>

                <div className={styles["field"]}>
                  {isMobileStep ? <span className={styles["countryCode"]}>{card.countryCode}</span> : null}
                  <input
                    ref={inputRef}
                    id={inputId}
                    name={isMobileStep ? "mobile" : "code"}
                    type="tel"
                    inputMode="numeric"
                    autoComplete={isMobileStep ? "tel-national" : "one-time-code"}
                    maxLength={isMobileStep ? 15 : 6}
                    placeholder={isMobileStep ? card.mobilePlaceholder : card.otpPlaceholder}
                    value={isMobileStep ? mobileValue : codeValue}
                    onChange={(e) => {
                      if (isMobileStep) {
                        setMobileValue(e.target.value);
                      } else {
                        setCodeValue(e.target.value.replace(/\D/g, "").slice(0, 6));
                      }
                      if (errorMessage) setErrorMessage("");
                    }}
                    aria-invalid={errorMessage ? true : undefined}
                    aria-describedby={errorMessage ? errorId : undefined}
                    className={styles["input"]}
                    required
                  />
                </div>

                {errorMessage ? (
                  <p id={errorId} className={styles["errorText"]} role="alert" aria-live="polite">
                    {errorMessage}
                  </p>
                ) : null}

                <button type="submit" className={styles["submitBtn"]} disabled={submitting}>
                  <span>
                    {isMobileStep
                      ? submitting
                        ? card.verifyingLabel
                        : card.submitLabel
                      : submitting
                        ? card.verifyingLabel
                        : card.verifyLabel}
                  </span>
                  <ArrowRight size={20} strokeWidth={2} aria-hidden="true" />
                </button>
              </form>

              {!isMobileStep ? (
                <button type="button" onClick={goBackToMobile} className={styles["switchBtn"]}>
                  {card.changeNumberLabel}
                </button>
              ) : null}

              <div className={styles["notice"]}>
                <ShieldCheck
                  size={34}
                  strokeWidth={1.6}
                  className="shrink-0 text-[#0b6f6c]"
                  aria-hidden="true"
                />
                <span className={styles["noticeSep"]} aria-hidden="true" />
                <span>{card.noticeText}</span>
              </div>

              <p className={styles["legal"]}>
                {card.legalPrefix}{" "}
                <Link href={card.termsHref} className={styles["inlineLink"]}>
                  {card.termsLabel}
                </Link>{" "}
                {card.legalConjunction}{" "}
                <Link href={card.privacyHref} className={styles["inlineLink"]}>
                  {card.privacyLabel}
                </Link>
                .
              </p>

              <Link href={card.helpHref} className={styles["helpLink"]}>
                {card.helpLabel}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
