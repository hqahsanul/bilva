"use client";

import { useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { BILVA_SITE_SHELL_CLASS } from "@/lib/bilva-site-shell";
import { LOGIN_PATH } from "@/lib/bilva-collection-routes";
import { safeReturnPath } from "@/lib/bilva-auth-routes";
import { signupCustomer, startCustomerOtp, verifyCustomerOtp } from "@/lib/bilva-customer-session";
import { useCustomerSession } from "@/lib/bilva-customer-session-context";
import { LOGIN_DATA } from "@/data/bilva/login";
import styles from "./bilva-login-page.module.css";

type Step = "mobile" | "name" | "otp";
type Mode = "signin" | "signup";

export function BilvaLoginPage() {
  const { hero, card } = LOGIN_DATA;

  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, ready } = useCustomerSession();
  const mode: Mode = searchParams.get("mode") === "signup" ? "signup" : "signin";
  const nextHref = safeReturnPath(searchParams.get("next"));
  const cardHeadingId = useId();
  const inputId = useId();
  const errorId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<Step>("mobile");
  const [mobileValue, setMobileValue] = useState("");
  const [nameValue, setNameValue] = useState("");
  const [codeValue, setCodeValue] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const isMobileStep = step === "mobile";
  const isNameStep = step === "name";

  useEffect(() => {
    setStep("mobile");
    setCodeValue("");
    setErrorMessage("");
  }, [mode]);

  useEffect(() => {
    if (ready && user) router.replace(nextHref);
  }, [ready, user, nextHref, router]);

  const focusInput = () => window.setTimeout(() => inputRef.current?.focus(), 0);

  const goBack = () => {
    setErrorMessage("");
    setCodeValue("");
    if (step === "otp" && mode === "signup") {
      setStep("name");
    } else if (step === "name") {
      setStep("mobile");
    } else {
      setStep("mobile");
    }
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
        const started = await startCustomerOtp(digits.slice(-10));
        if (mode === "signin" && !started.exists) {
          setErrorMessage("No account for this number. Create an account to continue.");
          return;
        }
        if (mode === "signup" && started.exists) {
          setErrorMessage("This number already has an account. Sign in instead.");
          return;
        }
        setStep(mode === "signup" ? "name" : "otp");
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

    if (isNameStep) {
      if (nameValue.trim().length < 2) {
        setErrorMessage("Enter your name.");
        inputRef.current?.focus();
        return;
      }
      setStep("otp");
      setCodeValue("");
      setErrorMessage("");
      focusInput();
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
      const phone = mobileValue.replace(/\D/g, "").slice(-10);
      if (mode === "signup") {
        await signupCustomer(phone, code, nameValue.trim());
      } else {
        await verifyCustomerOtp(phone, code);
      }
      router.push(nextHref);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : card.otpError);
      setCodeValue("");
      inputRef.current?.focus();
      setSubmitting(false);
    }
  };

  if (ready && user) return null;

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
                {mode === "signup" ? "Create your account" : card.heading}
              </h1>
              <div className={styles["cardRule"]} aria-hidden="true" />
              <p className={styles["sub"]}>
                {isMobileStep
                  ? mode === "signup"
                    ? "Create an account with your mobile number."
                    : "Sign in with your mobile number."
                  : isNameStep
                    ? "What should we call you?"
                    : card.otpSubtitle}
              </p>

              <form onSubmit={handleSubmit} aria-labelledby={cardHeadingId} noValidate>
                <label htmlFor={inputId} className={styles["label"]}>
                  {isMobileStep ? card.mobileLabel : isNameStep ? "Full name" : card.otpLabel}
                </label>

                <div className={styles["field"]}>
                  {isMobileStep ? <span className={styles["countryCode"]}>{card.countryCode}</span> : null}
                  <input
                    ref={inputRef}
                    id={inputId}
                    name={isMobileStep ? "mobile" : isNameStep ? "name" : "code"}
                    type={isNameStep ? "text" : "tel"}
                    inputMode={isNameStep ? "text" : "numeric"}
                    autoComplete={isMobileStep ? "tel-national" : isNameStep ? "name" : "one-time-code"}
                    maxLength={isMobileStep ? 15 : isNameStep ? 80 : 6}
                    placeholder={
                      isMobileStep ? card.mobilePlaceholder : isNameStep ? "Your name" : card.otpPlaceholder
                    }
                    value={isMobileStep ? mobileValue : isNameStep ? nameValue : codeValue}
                    onChange={(e) => {
                      if (isMobileStep) {
                        setMobileValue(e.target.value);
                      } else if (isNameStep) {
                        setNameValue(e.target.value);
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
                    {submitting
                      ? card.verifyingLabel
                      : isMobileStep
                        ? card.submitLabel
                        : isNameStep
                          ? "Continue"
                          : mode === "signup"
                            ? "Create account"
                            : card.verifyLabel}
                  </span>
                  <ArrowRight size={20} strokeWidth={2} aria-hidden="true" />
                </button>
              </form>

              {!isMobileStep ? (
                <button type="button" onClick={goBack} className={styles["switchBtn"]}>
                  {step === "otp" && mode === "signup" ? "Change name" : card.changeNumberLabel}
                </button>
              ) : (
                <Link
                  href={mode === "signup" ? LOGIN_PATH : `${LOGIN_PATH}?mode=signup`}
                  className={styles["switchBtn"]}
                >
                  {mode === "signup" ? "Already have an account? Sign in" : "New here? Create an account"}
                </Link>
              )}

              <div className={styles["notice"]}>
                <ShieldCheck
                  size={34}
                  strokeWidth={1.6}
                  className="shrink-0 text-[#0b6f6c]"
                  aria-hidden="true"
                />
                <span className={styles["noticeSep"]} aria-hidden="true" />
                <span>
                  {mode === "signup"
                    ? "Your account is created only after the code is verified."
                    : "We sign you in only after the code is verified."}
                </span>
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
