"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BILVA_SITE_SHELL_CLASS } from "@/lib/bilva-site-shell";
import { getRewards, redeemGiftCard, submitPan, type RewardsView } from "@/lib/bilva-account-commerce";

const field =
  "mt-1 h-12 w-full rounded-[10px] border border-[#D7DACE] bg-white px-3.5 font-sans text-[16px] font-medium uppercase text-[#163028] shadow-[0_1px_2px_rgba(22,48,40,0.04)] outline-none transition-[border-color,box-shadow] placeholder:font-normal placeholder:normal-case placeholder:text-[#8b968e] hover:border-[#b7c0ae] focus:border-[#1A3324] focus:ring-2 focus:ring-[#1A3324]/10";

function inr(value: number) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(value);
}

export function BilvaRewardsPage() {
  const [view, setView] = useState<RewardsView | null>(null);
  const [pan, setPan] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<"pan" | "card" | "">("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    void getRewards()
      .then(setView)
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load rewards."));
  }, []);

  async function onPan(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNote("");
    setBusy("pan");
    try {
      setView(await submitPan(pan));
      setPan("");
      setNote("PAN format accepted. Only the masked number is stored.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "PAN was not accepted.");
    } finally {
      setBusy("");
    }
  }

  async function onCard(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNote("");
    setBusy("card");
    try {
      setView(await redeemGiftCard(code));
      setCode("");
      setNote("Gift card added to your wallet.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not redeem the card.");
    } finally {
      setBusy("");
    }
  }

  return (
    <section className="bg-[#F7F4EE] pb-20 pt-8">
      <div className={BILVA_SITE_SHELL_CLASS}>
        <p className="font-sans text-[13px] font-medium text-[#6A736C]">
          <Link href="/my-bilva" className="hover:text-[#143028]">
            My Bilva
          </Link>
          <span className="mx-2">/</span>
          Rewards
        </p>
        <h1 className="mt-3 font-serif text-[clamp(2.2rem,4vw,3rem)] font-medium text-[#163028]">Rewards</h1>
        <p className="mt-2 max-w-xl font-sans text-[16px] leading-relaxed text-[#3A4F46]">
          Points, wallet balance, your referral code, and a PAN format check. A KYC bureau is not connected.
        </p>

        {!view ? (
          <div className="mt-8 rounded-[18px] bg-white p-8 font-sans text-[15px] text-[#5C6B62]">
            {error || "Loading your rewards…"}
          </div>
        ) : (
          <>
            <div className="mt-8 grid gap-3 sm:grid-cols-3">
              <div className="rounded-[18px] bg-[#1A3324] px-5 py-6 text-white">
                <p className="font-sans text-[12px] font-semibold uppercase tracking-[0.1em] text-[#C9D4C4]">Points</p>
                <p className="mt-2 font-serif text-[2.4rem] leading-none">{view.points}</p>
                <p className="mt-3 font-sans text-[13px] leading-relaxed text-[#C9D4C4]">{view.pointRule}</p>
              </div>
              <div className="rounded-[18px] bg-white px-5 py-6">
                <p className="font-sans text-[12px] font-semibold uppercase tracking-[0.1em] text-[#6A736C]">Wallet</p>
                <p className="mt-2 font-serif text-[2.4rem] leading-none text-[#163028]">{inr(view.wallet)}</p>
                <p className="mt-3 font-sans text-[13px] text-[#5C6B62]">From gift cards and gold sales.</p>
              </div>
              <div className="rounded-[18px] bg-white px-5 py-6">
                <p className="font-sans text-[12px] font-semibold uppercase tracking-[0.1em] text-[#6A736C]">Referral</p>
                <p className="mt-2 font-serif text-[1.7rem] leading-none text-[#163028]">{view.referralCode}</p>
                <button
                  type="button"
                  className="mt-3 font-sans text-[13px] font-semibold text-[#1A3324] underline"
                  onClick={() => {
                    void navigator.clipboard.writeText(view.referralCode).then(() => {
                      setCopied(true);
                      window.setTimeout(() => setCopied(false), 1600);
                    });
                  }}
                >
                  {copied ? "Copied" : "Copy code"}
                </button>
              </div>
            </div>

            <div className="mt-6 grid items-start gap-5 lg:grid-cols-2">
              <form onSubmit={(e) => void onPan(e)} className="rounded-[18px] bg-white p-6">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="font-serif text-[1.6rem] text-[#163028]">PAN check</h2>
                  <span className="rounded-full bg-[#E7ECDD] px-3 py-1 font-sans text-[12px] font-semibold text-[#1A3324]">
                    {view.kycStatus}
                  </span>
                </div>
                <p className="mt-2 font-sans text-[14px] leading-relaxed text-[#5C6B62]">
                  Format only. {view.panMask ? `Stored as ${view.panMask}.` : "The full number is not stored."}
                </p>
                <label className="mt-5 block font-sans text-[13px] font-semibold text-[#163028]">
                  PAN
                  <input
                    required
                    maxLength={10}
                    autoComplete="off"
                    placeholder="ABCDE1234F"
                    value={pan}
                    onChange={(e) => setPan(e.target.value.toUpperCase())}
                    className={field}
                  />
                </label>
                <button
                  type="submit"
                  disabled={busy !== ""}
                  className="mt-4 h-12 rounded-[8px] bg-[#1A3324] px-5 font-sans text-[15px] font-semibold text-white disabled:opacity-60"
                >
                  {busy === "pan" ? "Checking…" : "Check PAN"}
                </button>
              </form>

              <form onSubmit={(e) => void onCard(e)} className="rounded-[18px] bg-white p-6">
                <h2 className="font-serif text-[1.6rem] text-[#163028]">Gift card</h2>
                <p className="mt-2 font-sans text-[14px] leading-relaxed text-[#5C6B62]">
                  Redeem a code issued by the Bilva team. The balance moves into your wallet.
                </p>
                <label className="mt-5 block font-sans text-[13px] font-semibold text-[#163028]">
                  Code
                  <input
                    required
                    placeholder="BILVA1000"
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    className={field}
                  />
                </label>
                <button
                  type="submit"
                  disabled={busy !== ""}
                  className="mt-4 h-12 rounded-[8px] border border-[#1A3324] bg-white px-5 font-sans text-[15px] font-semibold text-[#1A3324] disabled:opacity-60"
                >
                  {busy === "card" ? "Adding…" : "Add to wallet"}
                </button>
              </form>
            </div>

            {note ? <p className="mt-4 font-sans text-[14px] font-medium text-[#1A3324]">{note}</p> : null}
            {error ? (
              <p role="alert" className="mt-4 font-sans text-[14px] text-[#8A3B2A]">
                {error}
              </p>
            ) : null}
          </>
        )}
      </div>
    </section>
  );
}
