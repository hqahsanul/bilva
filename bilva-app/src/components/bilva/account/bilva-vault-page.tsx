"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BILVA_SITE_SHELL_CLASS } from "@/lib/bilva-site-shell";
import { buyVault, getVault, sellVault, type VaultView } from "@/lib/bilva-account-commerce";

function inr(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: value % 1 === 0 ? 0 : 2,
  }).format(value);
}

function formatGrams(value: number) {
  return new Intl.NumberFormat("en-IN", { maximumFractionDigits: 3 }).format(value);
}

export function BilvaVaultPage() {
  const [view, setView] = useState<VaultView | null>(null);
  const [amount, setAmount] = useState("5000");
  const [grams, setGrams] = useState("0.1");
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<"buy" | "sell" | "">("");

  function load() {
    return getVault()
      .then(setView)
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load the vault."));
  }
  useEffect(() => {
    void load();
  }, []);

  const rupees = Number(amount);
  const sellGrams = Number(grams);
  const buyGrams =
    view && rupees > 0 ? Math.round((rupees / 1.03 / view.buyRate) * 1000) / 1000 : 0;
  const sellRupees = view && sellGrams > 0 ? Math.round(sellGrams * view.sellRate) : 0;

  async function act(kind: "buy" | "sell") {
    setError("");
    setNote("");
    setBusy(kind);
    try {
      setView(kind === "buy" ? await buyVault(rupees) : await sellVault(sellGrams));
      setNote(kind === "buy" ? "Gold added to your vault." : "Sale credited to your wallet.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the vault.");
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
          Gold Vault
        </p>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-serif text-[clamp(2.2rem,4vw,3rem)] font-medium text-[#163028]">Gold Vault</h1>
            <p className="mt-2 max-w-xl font-sans text-[16px] leading-relaxed text-[#3A4F46]">
              Buy, hold, and sell 24K gold on a sample ledger. A live vault partner is not connected.
            </p>
          </div>
        </div>

        {!view ? (
          <div className="mt-8 rounded-[18px] bg-white p-8 font-sans text-[15px] text-[#5C6B62]">
            {error || "Loading your vault…"}
          </div>
        ) : (
          <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(20rem,0.85fr)]">
            <div className="flex flex-col gap-5">
              <div className="rounded-[18px] bg-[#1A3324] px-7 py-8 text-white">
                <p className="font-sans text-[13px] font-semibold uppercase tracking-[0.14em] text-[#C9D4C4]">
                  Vault balance
                </p>
                <p className="mt-3 font-serif text-[clamp(2.8rem,5vw,4rem)] font-medium leading-none">
                  {formatGrams(view.balanceGrams)}
                  <span className="ml-2 font-sans text-[1.25rem] font-medium text-[#C9D4C4]">grams</span>
                </p>
                <p className="mt-4 font-sans text-[15px] text-[#E7ECDD]">
                  {view.purity} · {view.partner}
                </p>
                <p className="mt-5 max-w-lg font-sans text-[14px] leading-relaxed text-[#C9D4C4]">{view.disclosure}</p>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                {[
                  ["Buy rate", `${inr(view.buyRate)} / g`],
                  ["Sell rate", `${inr(view.sellRate)} / g`],
                  ["Spread", view.spread],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-[14px] bg-white px-4 py-4">
                    <p className="font-sans text-[12px] font-semibold uppercase tracking-[0.08em] text-[#6A736C]">{label}</p>
                    <p className="mt-1 font-serif text-[1.35rem] text-[#163028]">{value}</p>
                  </div>
                ))}
              </div>

              <div className="rounded-[18px] bg-white p-6">
                <h2 className="font-serif text-[1.6rem] text-[#163028]">Activity</h2>
                {view.transactions.length === 0 ? (
                  <p className="mt-3 font-sans text-[15px] text-[#5C6B62]">No buys or sells yet.</p>
                ) : (
                  <ul className="mt-4 flex flex-col">
                    {view.transactions.map((txn) => (
                      <li key={txn.id} className="flex items-center justify-between gap-4 border-t border-[#E7ECDD] py-3 first:border-t-0">
                        <div>
                          <p className="font-sans text-[15px] font-semibold capitalize text-[#163028]">{txn.type}</p>
                          <p className="font-sans text-[13px] text-[#6A736C]">
                            {formatGrams(txn.grams)} g
                            {txn.gst ? ` · GST ${inr(txn.gst)}` : ""}
                          </p>
                        </div>
                        <p className="font-sans text-[15px] font-semibold text-[#163028]">{inr(txn.amount)}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-5">
              <form
                className="rounded-[18px] bg-white p-6"
                onSubmit={(e) => {
                  e.preventDefault();
                  void act("buy");
                }}
              >
                <h2 className="font-serif text-[1.6rem] text-[#163028]">Buy gold</h2>
                <p className="mt-1 font-sans text-[14px] leading-relaxed text-[#5C6B62]">
                  The amount includes 3% GST. Metal value is converted at the buy rate.
                </p>
                <label className="mt-5 block font-sans text-[13px] font-semibold text-[#163028]">
                  Amount (₹)
                  <input
                    required
                    inputMode="decimal"
                    min={100}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="mt-1 h-12 w-full rounded-[10px] border border-[#D7DACE] bg-white px-3.5 font-sans text-[16px] font-medium text-[#163028] shadow-[0_1px_2px_rgba(22,48,40,0.04)] outline-none transition-[border-color,box-shadow] hover:border-[#b7c0ae] focus:border-[#1A3324] focus:ring-2 focus:ring-[#1A3324]/10"
                  />
                </label>
                <p className="mt-3 font-sans text-[14px] text-[#3A4F46]">About {buyGrams || 0} g of 24K gold.</p>
                <button
                  type="submit"
                  disabled={busy !== ""}
                  className="mt-4 h-12 w-full rounded-[8px] bg-[#1A3324] font-sans text-[15px] font-semibold text-white disabled:opacity-60"
                >
                  {busy === "buy" ? "Buying…" : "Buy gold"}
                </button>
              </form>

              <form
                className="rounded-[18px] bg-white p-6"
                onSubmit={(e) => {
                  e.preventDefault();
                  void act("sell");
                }}
              >
                <h2 className="font-serif text-[1.6rem] text-[#163028]">Sell gold</h2>
                <p className="mt-1 font-sans text-[14px] leading-relaxed text-[#5C6B62]">
                  Sold grams are credited to your Bilva wallet at the sell rate.
                </p>
                <label className="mt-5 block font-sans text-[13px] font-semibold text-[#163028]">
                  Grams
                  <input
                    required
                    inputMode="decimal"
                    min={0.001}
                    step="0.001"
                    value={grams}
                    onChange={(e) => setGrams(e.target.value)}
                    className="mt-1 h-12 w-full rounded-[10px] border border-[#D7DACE] bg-white px-3.5 font-sans text-[16px] font-medium text-[#163028] shadow-[0_1px_2px_rgba(22,48,40,0.04)] outline-none transition-[border-color,box-shadow] hover:border-[#b7c0ae] focus:border-[#1A3324] focus:ring-2 focus:ring-[#1A3324]/10"
                  />
                </label>
                <p className="mt-3 font-sans text-[14px] text-[#3A4F46]">About {inr(sellRupees)} to your wallet.</p>
                <button
                  type="submit"
                  disabled={busy !== ""}
                  className="mt-4 h-12 w-full rounded-[8px] border border-[#1A3324] bg-white font-sans text-[15px] font-semibold text-[#1A3324] disabled:opacity-60"
                >
                  {busy === "sell" ? "Selling…" : "Sell to wallet"}
                </button>
              </form>

              {note ? <p className="font-sans text-[14px] font-medium text-[#1A3324]">{note}</p> : null}
              {error ? (
                <p role="alert" className="font-sans text-[14px] text-[#8A3B2A]">
                  {error}
                </p>
              ) : null}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
