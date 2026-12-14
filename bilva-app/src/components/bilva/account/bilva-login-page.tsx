"use client";

import { useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { BILVA_SITE_SHELL_CLASS } from "@/lib/bilva-site-shell";
import { LOGIN_PATH } from "@/lib/bilva-collection-routes";
import { safeReturnPath } from "@/lib/bilva-auth-routes";
import {
  signupCustomer,
  startCustomerOtp,
  verifyCustomerOtp,
  type CustomerAuthChannel,
} from "@/lib/bilva-customer-session";
import { useCustomerSession } from "@/lib/bilva-customer-session-context";
import { LOGIN_DATA } from "@/data/bilva/login";
import type { CommerceChromePayload } from "@/lib/bilva-landing-chrome-server";
import styles from "./bilva-login-page.module.css";

type Step = "identity" | "name" | "otp";
type Mode = "signin" | "signup";

export function BilvaLoginPage({ chrome }: { chrome?: CommerceChromePayload | null } = {}) {
  const hero = {
    ...LOGIN_DATA.hero,
    ...(chrome?.heading ? { heading: chrome.heading } : {}),
    ...(chrome?.subtitle ? { subtitle: chrome.subtitle } : {}),
    ...(chrome?.heroImageSrc ? { imageSrc: chrome.heroImageSrc } : {}),
    ...(chrome?.heroImageAlt ? { imageAlt: chrome.heroImageAlt } : {}),
  };
  const card = {
    ...LOGIN_DATA.card,
    ...(chrome?.cardHeading || chrome?.title
      ? { heading: chrome.cardHeading || chrome.title || LOGIN_DATA.card.heading }
      : {}),
    ...(chrome?.cardSubtitle ? { subtitle: chrome.cardSubtitle } : {}),
  };

  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, ready } = useCustomerSession();
  const mode: Mode = searchParams.get("mode") === "signup" ? "signup" : "signin";
  const nextHref = safeReturnPath(searchParams.get("next"));
  const cardHeadingId = useId();
  const inputId = useId();
  const errorId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  const [channel, setChannel] = useState<CustomerAuthChannel>("phone");
  const [step, setStep] = useState<Step>("identity");
  const [mobileValue, setMobileValue] = useState("");
  const [emailValue, setEmailValue] = useState("");
  const [nameValue, setNameValue] = useState("");
  const [codeHint, setCodeHint] = useState("");
  const [codeValue, setCodeValue] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const isIdentityStep = step === "identity";
  const isNameStep = step === "name";
  const isPhone = channel === "phone";

  useEffect(() => {
    setStep("identity");
    setChannel("phone");
    setCodeValue("");
    setErrorMessage("");
  }, [mode]);

  useEffect(() => {
    if (ready && user) router.replace(nextHref);
  }, [ready, user, nextHref, router]);

  const focusInput = () => window.setTimeout(() => inputRef.current?.focus(), 0);

  const switchChannel = (next: CustomerAuthChannel) => {
    if (next === channel) return;
    setChannel(next);
    setErrorMessage("");
    setStep("identity");
    setCodeValue("");
    focusInput();
  };

  const goBack = () => {
    setErrorMessage("");
    setCodeValue("");
    if (step === "otp" && mode === "signup") {
      setStep("name");
    } else if (step === "name") {
      setStep("identity");
    } else {
      setStep("identity");
    }
    focusInput();
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;

    if (isIdentityStep) {
      if (isPhone) {
        const digits = mobileValue.replace(/\D/g, "");
        if (digits.length < 10) {
          setErrorMessage(card.mobileError);
          inputRef.current?.focus();
          return;
        }
      } else {
        const email = emailValue.trim();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          setErrorMessage(card.emailError);
          inputRef.current?.focus();
          return;
        }
      }

      setSubmitting(true);
      setErrorMessage("");
      try {
        const started = await startCustomerOtp(
          isPhone
            ? { channel: "phone", phone: mobileValue.replace(/\D/g, "").slice(-10) }
            : { channel: "email", email: emailValue.trim() },
        );
        if (mode === "signin" && !started.exists) {
          setErrorMessage(
            isPhone
              ? "No account for this number. Create an account to continue."
              : "No account for this email. Create an account to continue.",
          );
          return;
        }
        if (mode === "signup" && started.exists) {
          setErrorMessage(
            isPhone
              ? "This number already has an account. Sign in instead."
              : "This email already has an account. Sign in instead.",
          );
          return;
        }
        setCodeHint(
          started.devCode
            ? "Development code · " + started.devCode
            : started.delivery === "local"
              ? "Enter the one-time code from your local operator."
              : "",
        );
        setStep(mode === "signup" ? "name" : "otp");
        setCodeValue("");
        focusInput();
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : isPhone ? card.mobileError : card.emailError,
        );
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
      const identity = isPhone
        ? { channel: "phone" as const, phone: mobileValue.replace(/\D/g, "").slice(-10) }
        : { channel: "email" as const, email: emailValue.trim() };
      if (mode === "signup") {
        await signupCustomer({ ...identity, code, name: nameValue.trim() });
      } else {
        await verifyCustomerOtp({ ...identity, code });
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

  const identityLabel = isPhone ? card.mobileLabel : card.emailLabel;
  const otpSubtitle = isPhone ? card.otpSubtitleWhatsApp : card.otpSubtitleEmail;

  return (
    <section className={styles["page"]} aria-labelledby={cardHeadingId}>
      <div className={BILVA_SITE_SHELL_CLASS}>
        <div className={styles["split"]}>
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

          <div className={styles["panel"]}>
            <div className={styles["card"]}>
              <h1 id={cardHeadingId} className={styles["cardTitle"]}>
                {mode === "signup" ? "Create your account" : card.heading}
              </h1>
              <div className={styles["cardRule"]} aria-hidden="true" />
              <p className={styles["sub"]}>
                {isIdentityStep
                  ? isPhone
                    ? mode === "signup"
                      ? "Create an account with your mobile number."
                      : "Sign in with your mobile number."
                    : mode === "signup"
                      ? "Create an account with your email."
                      : "Sign in with your email."
                  : isNameStep
                    ? "What should we call you?"
                    : otpSubtitle}
              </p>

              <form onSubmit={handleSubmit} aria-labelledby={cardHeadingId} noValidate>
                <label htmlFor={inputId} className={styles["label"]}>
                  {isIdentityStep ? identityLabel : isNameStep ? "Full name" : card.otpLabel}
                </label>

                <div className={styles["field"]}>
                  {isIdentityStep && isPhone ? (
                    <span className={styles["countryCode"]}>{card.countryCode}</span>
                  ) : null}
                  <input
                    ref={inputRef}
                    id={inputId}
                    name={
                      isIdentityStep ? (isPhone ? "mobile" : "email") : isNameStep ? "name" : "code"
                    }
                    type={
                      isIdentityStep ? (isPhone ? "tel" : "email") : isNameStep ? "text" : "tel"
                    }
                    inputMode={
                      isIdentityStep
                        ? isPhone
                          ? "numeric"
                          : "email"
                        : isNameStep
                          ? "text"
                          : "numeric"
                    }
                    autoComplete={
                      isIdentityStep
                        ? isPhone
                          ? "tel-national"
                          : "email"
                        : isNameStep
                          ? "name"
                          : "one-time-code"
                    }
                    maxLength={isIdentityStep ? (isPhone ? 15 : 120) : isNameStep ? 80 : 6}
                    placeholder={
                      isIdentityStep
                        ? isPhone
                          ? card.mobilePlaceholder
                          : card.emailPlaceholder
                        : isNameStep
                          ? "Your name"
                          : card.otpPlaceholder
                    }
                    value={
                      isIdentityStep
                        ? isPhone
                          ? mobileValue
                          : emailValue
                        : isNameStep
                          ? nameValue
                          : codeValue
                    }
                    onChange={(e) => {
                      if (isIdentityStep) {
                        if (isPhone) setMobileValue(e.target.value);
                        else setEmailValue(e.target.value);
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

                {codeHint && step === "otp" && <p>{codeHint}</p>}
                <button type="submit" className={styles["submitBtn"]} disabled={submitting}>
                  <span>
                    {submitting
                      ? card.verifyingLabel
                      : isIdentityStep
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

              {isIdentityStep ? (
                <>
                  <div className={styles["orRow"]} role="separator" aria-label={card.orLabel}>
                    <span>{card.orLabel}</span>
                  </div>
                  <button
                    type="button"
                    className={styles["altChannelBtn"]}
                    onClick={() => switchChannel(isPhone ? "email" : "phone")}
                  >
                    {isPhone ? card.continueWithEmail : card.continueWithMobile}
                  </button>
                </>
              ) : (
                <button type="button" onClick={goBack} className={styles["switchBtn"]}>
                  {step === "otp" && mode === "signup"
                    ? "Change name"
                    : isPhone
                      ? card.changeNumberLabel
                      : card.changeEmailLabel}
                </button>
              )}

              <Link
                href={mode === "signup" ? LOGIN_PATH : `${LOGIN_PATH}?mode=signup`}
                className={styles["modeSwitch"]}
              >
                {mode === "signup"
                  ? "Already have an account? Sign in"
                  : "New here? Create an account"}
              </Link>

              <div className={styles["notice"]}>
                <ShieldCheck
                  size={34}
                  strokeWidth={1.6}
                  className="shrink-0 text-[#0b6f6c]"
                  aria-hidden="true"
                />
                <span className={styles["noticeSep"]} aria-hidden="true" />
                <span>
                  {isPhone
                    ? mode === "signup"
                      ? "We send a WhatsApp code. Your account is created only after it is verified."
                      : "We send a WhatsApp code and sign you in only after it is verified."
                    : mode === "signup"
                      ? "We send an email code. Your account is created only after it is verified."
                      : "We send an email code and sign you in only after it is verified."}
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
