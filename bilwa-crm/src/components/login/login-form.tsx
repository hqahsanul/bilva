"use client";

import { useEffect, useState, type FormEvent } from "react";
import { LoginCodeInput } from "@/components/login/login-code-input";
import { LoginField } from "@/components/login/login-field";
import { ArrowRightIcon, ShieldCheckIcon } from "@/components/login/login-icons";
import { LoginMfaSetup } from "@/components/login/login-mfa-setup";
import { adminStart, adminVerifyMfa, adminVerifyOtp, type AdminOtpResponse } from "@/lib/auth";

type LoginFormProps = {
  onComplete: () => void;
};

type Step = 1 | 2 | 3;

const RESEND_COOLDOWN_SECONDS = 30;

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback;
}

export function LoginForm({ onComplete }: LoginFormProps) {
  const [step, setStep] = useState<Step>(1);
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [mfaCode, setMfaCode] = useState("");
  const [challenge, setChallenge] = useState<AdminOtpResponse | null>(null);
  const [devCode, setDevCode] = useState("");
  const [staticOtp, setStaticOtp] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = window.setTimeout(() => setResendIn((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [resendIn]);

  function restart(message = "") {
    setStep(1);
    setOtp("");
    setMfaCode("");
    setChallenge(null);
    setDevCode("");
    setStaticOtp(false);
    setNotice("");
    setError(message);
  }

  async function sendCode() {
    const result = await adminStart(email);
    setDevCode(result.devCode ?? "");
    setStaticOtp(result.otpDelivery === "static");
    setResendIn(RESEND_COOLDOWN_SECONDS);
  }

  async function submitEmail() {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      throw new Error("Enter a valid email address.");
    }
    await sendCode();
    setOtp("");
    setStep(2);
  }

  async function submitOtp(code = otp) {
    const result = await adminVerifyOtp(email, code);
    setChallenge(result);
    setMfaCode("");
    setStep(3);
  }

  async function submitMfa(code = mfaCode) {
    if (!challenge) {
      restart("Sign-in session expired. Start again.");
      return;
    }
    try {
      await adminVerifyMfa(challenge.challenge_token, code);
    } catch (mfaError) {
      const message = errorMessage(mfaError, "Unable to verify the code.");
      if (/expired|start again/i.test(message)) {
        restart(message);
        return;
      }
      setMfaCode("");
      throw mfaError;
    }
    onComplete();
  }

  async function run(action: () => Promise<void>, fallback: string) {
    if (submitting) return;
    setError("");
    setNotice("");
    setSubmitting(true);
    try {
      await action();
    } catch (actionError) {
      setError(errorMessage(actionError, fallback));
    } finally {
      setSubmitting(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step === 1) void run(submitEmail, "Unable to send the code.");
    else if (step === 2) void run(() => submitOtp(), "Unable to verify the code.");
    else void run(() => submitMfa(), "Unable to verify the code.");
  }

  function handleResend() {
    void run(async () => {
      await sendCode();
      setOtp("");
      setNotice("A new code has been sent.");
    }, "Unable to resend the code.");
  }

  const setup = challenge?.step === "mfa_setup" ? challenge.setup : null;
  const buttonLabel = step === 1 ? "Continue" : step === 2 ? "Verify OTP" : "Verify code";

  return (
    <div className="bilwa-login-card">
      <div className="bilwa-login-ornament" aria-hidden="true">
        <span />
        <svg width="22" height="14" viewBox="0 0 22 14" fill="#c9a227">
          <path d="M11 0c2.2 2.4 2.6 5.6 0 9.5C8.4 5.6 8.8 2.4 11 0Z" />
          <path d="M1 5c3.6-.6 7 .9 9.2 5.4C5.6 10.6 2.6 8.6 1 5Z" />
          <path d="M21 5c-3.6-.6-7 .9-9.2 5.4 4.6.2 7.6-1.8 9.2-5.4Z" />
        </svg>
        <span />
      </div>
      <h1>Sign in to Bilva Admin</h1>
      <p className="bilwa-login-step" aria-live="polite">
        Step {step} of 3
      </p>

      <form onSubmit={handleSubmit} noValidate>
        {step === 1 ? (
          <LoginField
            id="email"
            label="Email address"
            type="email"
            autoComplete="username"
            required
            autoFocus
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="admin@bilwa.example"
          />
        ) : null}

        {step === 2 ? (
          <>
            <LoginCodeInput
              id="otp"
              label="Enter OTP"
              hint={
                staticOtp
                  ? "Enter your one-time password to continue."
                  : "We've sent a one-time password to your email address."
              }
              value={otp}
              onChange={setOtp}
              onComplete={(code) => void run(() => submitOtp(code), "Unable to verify the code.")}
              disabled={submitting}
              autoFocus
            />
            <div className="bilwa-login-row">
              <button type="button" className="bilwa-login-link" onClick={() => restart()}>
                Use a different email
              </button>
              {staticOtp ? null : (
                <button
                  type="button"
                  className="bilwa-login-link"
                  onClick={handleResend}
                  disabled={submitting || resendIn > 0}
                >
                  {resendIn > 0 ? `Resend code in ${resendIn}s` : "Resend code"}
                </button>
              )}
            </div>
            {devCode ? <p className="bilwa-login-dev">Development code: {devCode}</p> : null}
          </>
        ) : null}

        {step === 3 ? (
          <>
            {setup ? <LoginMfaSetup secret={setup.secret} otpauthUrl={setup.otpauth_url} /> : null}
            <LoginCodeInput
              id="mfa"
              label="Enter code"
              hint={
                setup
                  ? "Enter the 6-digit code shown in your authenticator app to finish setup."
                  : "Enter the verification code to continue."
              }
              value={mfaCode}
              onChange={setMfaCode}
              onComplete={(code) => void run(() => submitMfa(code), "Unable to verify the code.")}
              disabled={submitting}
              autoFocus
            />
            <div className="bilwa-login-row">
              <button type="button" className="bilwa-login-link" onClick={() => restart()}>
                Start again
              </button>
            </div>
          </>
        ) : null}

        {notice ? <p className="bilwa-login-notice">{notice}</p> : null}
        {error ? (
          <p className="bilwa-login-error" role="alert">
            {error}
          </p>
        ) : null}

        <button className="bilwa-login-btn" type="submit" disabled={submitting}>
          {submitting ? "Please wait…" : buttonLabel}
          {!submitting ? <ArrowRightIcon /> : null}
        </button>
      </form>

      <div className="bilwa-login-secure">
        <ShieldCheckIcon />
        Secure access for authorised team members.
      </div>
    </div>
  );
}
