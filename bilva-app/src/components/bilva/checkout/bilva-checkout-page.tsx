"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, ChevronDown, Info, Mail, ShieldCheck, Smartphone } from "lucide-react";
import { BILVA_SITE_SHELL_CLASS } from "@/lib/bilva-site-shell";
import { BAG_PATH, CHECKOUT_DELIVERY_PATH, LOGIN_PATH } from "@/lib/bilva-collection-routes";
import { CHECKOUT_DATA } from "@/data/bilva/checkout";
import type { CommerceChromePayload } from "@/lib/bilva-landing-chrome-server";
import { formatInr } from "@/lib/bilva-account-commerce";
import { useBilvaBag } from "@/lib/bilva-bag-store";
import {
  getCustomerSession,
  restoreCustomerSession,
  signupCustomer,
  startCustomerOtp,
  verifyCustomerOtp,
} from "@/lib/bilva-customer-session";
import styles from "./bilva-checkout-page.module.css";

const COUNTRY_CODES = ["+91", "+1", "+44", "+971", "+65"];

export function BilvaCheckoutPage({ chrome }: { chrome?: CommerceChromePayload | null } = {}) {
  const {
    title: titleBase,
    mobileOtp,
    guest,
    guestNote,
    bag: bagCopy,
    insuredBanner,
  } = CHECKOUT_DATA;
  const title = chrome?.identifyTitle?.trim() || chrome?.title?.trim() || titleBase;

  const router = useRouter();
  const bag = useBilvaBag();
  const headingId = useId();
  const mobileInputId = useId();
  const emailInputId = useId();
  const otpFirstId = useId();
  const guestOtpFirstId = useId();
  const ccListId = useId();

  const [sessionReady, setSessionReady] = useState(false);
  const [busy, setBusy] = useState(false);

  const [countryCode, setCountryCode] = useState(mobileOtp.defaultCountryCode);
  const [isCcOpen, setIsCcOpen] = useState(false);
  const [phoneNumber, setPhoneNumber] = useState("");
  const [otpDigits, setOtpDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [otpSent, setOtpSent] = useState(false);
  const [otpMessage, setOtpMessage] = useState<{
    text: string;
    tone: "neutral" | "ok" | "err";
  }>({ text: "", tone: "neutral" });
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  const [guestEmail, setGuestEmail] = useState("");
  const [guestOtpDigits, setGuestOtpDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [guestOtpSent, setGuestOtpSent] = useState(false);
  const [guestExists, setGuestExists] = useState(false);
  const [guestMessage, setGuestMessage] = useState<{
    text: string;
    tone: "neutral" | "ok" | "err";
  }>({ text: "", tone: "neutral" });
  const [guestCooldown, setGuestCooldown] = useState(0);

  const mobileRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);
  const guestOtpRefs = useRef<(HTMLInputElement | null)[]>([]);
  const ccWrapRef = useRef<HTMLDivElement>(null);

  const bagTotal = useMemo(
    () => bag.items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
    [bag.items],
  );

  useEffect(() => {
    let cancelled = false;
    void restoreCustomerSession().then((session) => {
      if (cancelled) return;
      setSessionReady(true);
      if (session) router.replace(CHECKOUT_DELIVERY_PATH);
    });
    return () => {
      cancelled = true;
    };
  }, [router]);

  useEffect(() => {
    if (!bag.ready || !sessionReady) return;
    if (getCustomerSession()) return;
    if (!bag.items.length) router.replace(BAG_PATH);
  }, [bag.ready, bag.items.length, sessionReady, router]);

  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setCooldownSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownSeconds]);

  useEffect(() => {
    if (guestCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setGuestCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [guestCooldown]);

  useEffect(() => {
    if (!isCcOpen) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (ccWrapRef.current && !ccWrapRef.current.contains(e.target as Node)) {
        setIsCcOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [isCcOpen]);

  const fillOtp = (
    digits: string[],
    setDigits: (next: string[]) => void,
    refs: React.MutableRefObject<(HTMLInputElement | null)[]>,
    index: number,
    value: string,
  ) => {
    const cleaned = value.replace(/\D/g, "").slice(0, 1);
    const next = [...digits];
    next[index] = cleaned;
    setDigits(next);
    if (cleaned && index < digits.length - 1) refs.current[index + 1]?.focus();
  };

  const handleOtpKeyDown = (
    digits: string[],
    refs: React.MutableRefObject<(HTMLInputElement | null)[]>,
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>,
  ) => {
    if (e.key === "Backspace" && !digits[index] && index > 0) {
      refs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (
    setDigits: (next: string[]) => void,
    refs: React.MutableRefObject<(HTMLInputElement | null)[]>,
    length: number,
    e: React.ClipboardEvent<HTMLInputElement>,
  ) => {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, length);
    if (!pasted) return;
    e.preventDefault();
    const next = Array.from({ length }, (_, idx) => pasted[idx] ?? "");
    setDigits(next);
    refs.current[Math.min(pasted.length, length - 1)]?.focus();
  };

  const sendPhoneOtp = async () => {
    if (countryCode !== "+91" || phoneNumber.length !== 10) {
      setOtpMessage({
        text: "Enter a valid 10-digit Indian mobile number.",
        tone: "err",
      });
      mobileRef.current?.focus();
      return false;
    }
    const started = await startCustomerOtp({ channel: "phone", phone: phoneNumber });
    if (!started.exists) {
      setOtpMessage({
        text: "No account for this number. Create an account, then come back to checkout.",
        tone: "err",
      });
      setOtpSent(false);
      return false;
    }
    setOtpSent(true);
    setCooldownSeconds(30);
    setOtpMessage({
      text: started.devCode
        ? "Development code · " + started.devCode
        : started.delivery === "local"
          ? "Use the one-time code from your local operator."
          : `Enter the WhatsApp code for ${countryCode} ${phoneNumber}.`,
      tone: "ok",
    });
    otpRefs.current[0]?.focus();
    return true;
  };

  const handleResendOtp = () => {
    if (busy) return;
    setBusy(true);
    void sendPhoneOtp()
      .catch((err: unknown) => {
        setOtpMessage({
          text: err instanceof Error ? err.message : "We could not start sign-in.",
          tone: "err",
        });
      })
      .finally(() => setBusy(false));
  };

  const handleMobileContinue = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    void (async () => {
      setBusy(true);
      try {
        const code = otpDigits.join("");
        if (!otpSent || code.length < otpDigits.length) {
          await sendPhoneOtp();
          return;
        }
        await verifyCustomerOtp({ channel: "phone", phone: phoneNumber, code });
        setOtpMessage({ text: "Signed in. Continuing to delivery…", tone: "ok" });
        router.push(CHECKOUT_DELIVERY_PATH);
      } catch (err) {
        setOtpMessage({
          text: err instanceof Error ? err.message : "That code is not correct. Please try again.",
          tone: "err",
        });
        otpRefs.current[0]?.focus();
      } finally {
        setBusy(false);
      }
    })();
  };

  const sendGuestOtp = async () => {
    const trimmed = guestEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed)) {
      setGuestMessage({ text: "Enter a valid email address.", tone: "err" });
      emailRef.current?.focus();
      return false;
    }
    const started = await startCustomerOtp({ channel: "email", email: trimmed });
    setGuestExists(Boolean(started.exists));
    setGuestOtpSent(true);
    setGuestCooldown(30);
    setGuestMessage({
      text: started.devCode
        ? "Development code · " + started.devCode
        : started.delivery === "local"
          ? "Use the one-time code from your local operator."
          : started.exists
            ? `Enter the code sent to ${trimmed}.`
            : `Enter the code sent to ${trimmed} to continue as a guest.`,
      tone: "ok",
    });
    guestOtpRefs.current[0]?.focus();
    return true;
  };

  const handleGuestContinue = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    void (async () => {
      setBusy(true);
      try {
        const trimmed = guestEmail.trim();
        const code = guestOtpDigits.join("");
        if (!guestOtpSent || code.length < guestOtpDigits.length) {
          await sendGuestOtp();
          return;
        }
        if (guestExists) {
          await verifyCustomerOtp({ channel: "email", email: trimmed, code });
        } else {
          const nameFromEmail =
            trimmed
              .split("@")[0]
              ?.replace(/[._-]+/g, " ")
              .trim() || "Guest";
          await signupCustomer({
            channel: "email",
            email: trimmed,
            code,
            name: nameFromEmail,
          });
        }
        setGuestMessage({ text: "Continuing to delivery…", tone: "ok" });
        router.push(CHECKOUT_DELIVERY_PATH);
      } catch (err) {
        setGuestMessage({
          text: err instanceof Error ? err.message : "That code is not correct. Please try again.",
          tone: "err",
        });
        guestOtpRefs.current[0]?.focus();
      } finally {
        setBusy(false);
      }
    })();
  };

  if (!bag.ready || !sessionReady) {
    return (
      <section className={styles["page"]} aria-busy="true">
        <div className={BILVA_SITE_SHELL_CLASS}>
          <p className={styles["optSub"]}>Loading checkout…</p>
        </div>
      </section>
    );
  }

  return (
    <section className={styles["page"]} aria-labelledby={headingId}>
      <div className={BILVA_SITE_SHELL_CLASS}>
        <div className={styles["grid"]}>
          <div aria-label="Sign-in options">
            <h1 id={headingId} className={styles["heading"]}>
              {title}
            </h1>

            <div className={styles["opts"]}>
              <form onSubmit={handleMobileContinue} className={styles["opt"]} noValidate>
                <div className={styles["optHeader"]}>
                  <div className={styles["iconBox"]} aria-hidden="true">
                    <Smartphone size={24} strokeWidth={1.6} />
                  </div>
                  <div>
                    <h2 className={styles["optTitle"]}>{mobileOtp.title}</h2>
                    <p className={styles["optSub"]}>{mobileOtp.subtitle}</p>
                  </div>
                </div>

                <label htmlFor={mobileInputId} className={styles["label"]}>
                  {mobileOtp.mobileLabel}
                </label>
                <div className={styles["field"]}>
                  <div ref={ccWrapRef} className={styles["ccWrap"]}>
                    <button
                      type="button"
                      className={styles["ccBtn"]}
                      aria-haspopup="listbox"
                      aria-expanded={isCcOpen}
                      aria-controls={ccListId}
                      aria-label="Country code"
                      onClick={() => setIsCcOpen((open) => !open)}
                    >
                      <span>{countryCode}</span>
                      <ChevronDown
                        size={13}
                        strokeWidth={2}
                        className={`${styles["ccChevron"]} ${
                          isCcOpen ? styles["ccChevronOpen"] : ""
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                    {isCcOpen ? (
                      <ul
                        id={ccListId}
                        className={styles["ccList"]}
                        role="listbox"
                        aria-label="Country code"
                      >
                        {COUNTRY_CODES.map((code) => {
                          const selected = code === countryCode;
                          return (
                            <li
                              key={code}
                              role="option"
                              aria-selected={selected}
                              onClick={() => {
                                setCountryCode(code);
                                setIsCcOpen(false);
                              }}
                              className={`${styles["ccOption"]} ${
                                selected ? styles["ccOptionSelected"] : ""
                              }`}
                            >
                              <span>{code}</span>
                              {selected ? (
                                <Check size={14} strokeWidth={2.2} aria-hidden="true" />
                              ) : null}
                            </li>
                          );
                        })}
                      </ul>
                    ) : null}
                  </div>
                  <span className={styles["fieldSep"]} aria-hidden="true" />
                  <input
                    ref={mobileRef}
                    id={mobileInputId}
                    name="mobile"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    maxLength={10}
                    placeholder={mobileOtp.defaultPhone}
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value.replace(/\D/g, ""))}
                    className={styles["input"]}
                  />
                </div>

                {otpSent ? (
                  <>
                    <label
                      htmlFor={otpFirstId}
                      className={`${styles["label"]} ${styles["otpLabel"]}`}
                    >
                      {mobileOtp.otpLabel}
                    </label>
                    <div className={styles["otpRow"]}>
                      <div className={styles["otpGroup"]}>
                        {otpDigits.map((digit, index) => (
                          <input
                            key={index}
                            id={index === 0 ? otpFirstId : undefined}
                            ref={(el) => {
                              otpRefs.current[index] = el;
                            }}
                            type="text"
                            inputMode="numeric"
                            maxLength={1}
                            autoComplete={index === 0 ? "one-time-code" : undefined}
                            aria-label={`OTP digit ${index + 1}`}
                            value={digit}
                            onChange={(e) =>
                              fillOtp(otpDigits, setOtpDigits, otpRefs, index, e.target.value)
                            }
                            onKeyDown={(e) => handleOtpKeyDown(otpDigits, otpRefs, index, e)}
                            onPaste={(e) =>
                              handleOtpPaste(setOtpDigits, otpRefs, otpDigits.length, e)
                            }
                            className={styles["otpInput"]}
                          />
                        ))}
                      </div>
                      <button
                        type="button"
                        disabled={cooldownSeconds > 0 || busy}
                        onClick={handleResendOtp}
                        className={styles["resendBtn"]}
                      >
                        {cooldownSeconds > 0
                          ? `Resend in ${cooldownSeconds}s`
                          : mobileOtp.resendLabel}
                      </button>
                    </div>
                  </>
                ) : null}

                <div className={styles["spacer"]} />

                <button type="submit" className={styles["btn"]} disabled={busy}>
                  <span>{otpSent ? "Verify and continue" : mobileOtp.cta}</span>
                  <ArrowRight size={17} strokeWidth={1.8} aria-hidden="true" />
                </button>
                <p
                  className={`${styles["msg"]} ${
                    otpMessage.tone === "err"
                      ? styles["msgErr"]
                      : otpMessage.tone === "ok"
                        ? styles["msgOk"]
                        : ""
                  }`}
                  role="status"
                  aria-live="polite"
                >
                  {otpMessage.text}
                  {otpMessage.text.includes("Create an account") ? (
                    <>
                      {" "}
                      <Link href={`${LOGIN_PATH}?mode=signup`} className="underline">
                        Create account
                      </Link>
                    </>
                  ) : null}
                </p>
              </form>

              <form onSubmit={handleGuestContinue} className={styles["opt"]} noValidate>
                <div className={styles["optHeader"]}>
                  <div className={styles["iconBox"]} aria-hidden="true">
                    <Mail size={24} strokeWidth={1.6} />
                  </div>
                  <div>
                    <h2 className={styles["optTitle"]}>{guest.title}</h2>
                    <p className={styles["optSub"]}>{guest.subtitle}</p>
                  </div>
                </div>

                <label htmlFor={emailInputId} className={styles["label"]}>
                  {guest.emailLabel}
                </label>
                <div className={styles["field"]}>
                  <input
                    ref={emailRef}
                    id={emailInputId}
                    name="email"
                    type="email"
                    autoComplete="email"
                    autoCapitalize="none"
                    spellCheck={false}
                    placeholder={guest.placeholder}
                    value={guestEmail}
                    onChange={(e) => setGuestEmail(e.target.value)}
                    className={styles["input"]}
                  />
                </div>

                {guestOtpSent ? (
                  <>
                    <label
                      htmlFor={guestOtpFirstId}
                      className={`${styles["label"]} ${styles["otpLabel"]}`}
                    >
                      Enter OTP
                    </label>
                    <div className={styles["otpRow"]}>
                      <div className={styles["otpGroup"]}>
                        {guestOtpDigits.map((digit, index) => (
                          <input
                            key={index}
                            id={index === 0 ? guestOtpFirstId : undefined}
                            ref={(el) => {
                              guestOtpRefs.current[index] = el;
                            }}
                            type="text"
                            inputMode="numeric"
                            maxLength={1}
                            autoComplete={index === 0 ? "one-time-code" : undefined}
                            aria-label={`Guest OTP digit ${index + 1}`}
                            value={digit}
                            onChange={(e) =>
                              fillOtp(
                                guestOtpDigits,
                                setGuestOtpDigits,
                                guestOtpRefs,
                                index,
                                e.target.value,
                              )
                            }
                            onKeyDown={(e) =>
                              handleOtpKeyDown(guestOtpDigits, guestOtpRefs, index, e)
                            }
                            onPaste={(e) =>
                              handleOtpPaste(
                                setGuestOtpDigits,
                                guestOtpRefs,
                                guestOtpDigits.length,
                                e,
                              )
                            }
                            className={styles["otpInput"]}
                          />
                        ))}
                      </div>
                      <button
                        type="button"
                        disabled={guestCooldown > 0 || busy}
                        onClick={() => {
                          if (busy) return;
                          setBusy(true);
                          void sendGuestOtp()
                            .catch((err: unknown) => {
                              setGuestMessage({
                                text:
                                  err instanceof Error
                                    ? err.message
                                    : "We could not send the code.",
                                tone: "err",
                              });
                            })
                            .finally(() => setBusy(false));
                        }}
                        className={styles["resendBtn"]}
                      >
                        {guestCooldown > 0 ? `Resend in ${guestCooldown}s` : "Resend OTP"}
                      </button>
                    </div>
                  </>
                ) : null}

                <div className={styles["spacer"]} />

                <button type="submit" className={styles["btn"]} disabled={busy}>
                  <span>{guestOtpSent ? "Verify and continue" : guest.cta}</span>
                  <ArrowRight size={17} strokeWidth={1.8} aria-hidden="true" />
                </button>
                <p
                  className={`${styles["msg"]} ${
                    guestMessage.tone === "err"
                      ? styles["msgErr"]
                      : guestMessage.tone === "ok"
                        ? styles["msgOk"]
                        : ""
                  }`}
                  role="status"
                  aria-live="polite"
                >
                  {guestMessage.text}
                </p>
              </form>
            </div>

            <div className={styles["infoRow"]}>
              <Info size={18} strokeWidth={1.7} className="shrink-0" aria-hidden="true" />
              <span>{guestNote}</span>
            </div>
          </div>

          <aside className={styles["bag"]} aria-label={bagCopy.title}>
            <h2 className={styles["bagTitle"]}>{bagCopy.title}</h2>

            {bag.items.length ? (
              bag.items.map((item) => (
                <div key={item.id} className={styles["bagItem"]}>
                  <div className={styles["picWrap"]}>
                    <Image
                      src={item.image}
                      alt={item.alt}
                      fill
                      sizes="88px"
                      className="object-cover"
                    />
                  </div>
                  <div className={styles["bagItemMeta"]}>
                    <strong className={styles["bagItemName"]}>
                      {item.title}
                      {item.quantity > 1 ? ` × ${item.quantity}` : ""}
                    </strong>
                    <span className={styles["bagItemPrice"]}>
                      {formatInr(item.unitPrice * item.quantity)}
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <p className={styles["optSub"]}>
                Your bag is empty.{" "}
                <Link href={BAG_PATH} className="underline">
                  Return to bag
                </Link>
              </p>
            )}

            <div className={styles["totalBox"]}>
              <span>{bagCopy.totalLabel}</span>
              <strong className={styles["totalAmount"]}>{formatInr(bagTotal)}</strong>
            </div>
          </aside>
        </div>

        <div className={styles["insBanner"]}>
          <ShieldCheck size={26} strokeWidth={1.6} className="shrink-0" aria-hidden="true" />
          <span className={styles["insSep"]} aria-hidden="true" />
          <span>{insuredBanner.text}</span>
        </div>
      </div>
    </section>
  );
}
