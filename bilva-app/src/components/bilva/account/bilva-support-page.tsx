"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { BILVA_SITE_SHELL_CLASS } from "@/lib/bilva-site-shell";
import {
  createSupportTicket,
  listSupportTickets,
  type SupportTicket,
} from "@/lib/bilva-account-commerce";

const TOPICS = ["Order", "Delivery", "Documents", "Product", "Other"] as const;
const field =
  "mt-1 h-12 w-full rounded-[10px] border border-[#D7DACE] bg-white px-3.5 font-sans text-[15px] font-medium text-[#163028] outline-none transition-[border-color,box-shadow] placeholder:font-normal placeholder:text-[#8b968e] hover:border-[#b7c0ae] focus:border-[#1A3324] focus:ring-2 focus:ring-[#1A3324]/10";

export function BilvaSupportPage() {
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [issueType, setIssueType] = useState<(typeof TOPICS)[number]>("Order");
  const [orderId, setOrderId] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function load() {
    return listSupportTickets()
      .then((res) => setTickets(res.items))
      .catch(() => setTickets([]));
  }

  useEffect(() => {
    void load();
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await createSupportTicket({
        issueType,
        message: message.trim(),
        orderId: orderId.trim() || undefined,
      });
      setMessage("");
      setOrderId("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send your request.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="bg-[#F7F4EE] pb-16 pt-8">
      <div className={BILVA_SITE_SHELL_CLASS}>
        <p className="font-sans text-[13px] font-medium text-[#6A736C]">
          <Link href="/my-bilva" className="hover:text-[#143028]">
            My Bilva
          </Link>
          <span className="mx-2">/</span>
          Support
        </p>
        <h1 className="mt-3 font-serif text-[clamp(2.2rem,4vw,3rem)] font-medium text-[#163028]">
          Order support
        </h1>
        <p className="mt-2 max-w-xl font-sans text-[16px] text-[#3A4F46]">
          Ask about an order, delivery, or your documents. Replies are handled by the Bilva team.
        </p>

        <form onSubmit={(e) => void onSubmit(e)} className="mt-8 max-w-xl rounded-[18px] bg-white p-6">
          <label className="block font-sans text-[13px] font-semibold text-[#163028]">
            Topic
            <span className="relative mt-1 block">
              <select
                value={issueType}
                onChange={(e) => setIssueType(e.target.value as (typeof TOPICS)[number])}
                className={`${field} mt-0 appearance-none pr-10`}
              >
                {TOPICS.map((topic) => (
                  <option key={topic}>{topic}</option>
                ))}
              </select>
              <ChevronDown size={16} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[#5C6B62]" />
            </span>
          </label>
          <label className="mt-4 block font-sans text-[13px] font-semibold text-[#163028]">
            Order ID
            <input
              value={orderId}
              onChange={(e) => setOrderId(e.target.value)}
              placeholder="Optional, for example BLW102436"
              className={field}
            />
          </label>
          <label className="mt-4 block font-sans text-[13px] font-semibold text-[#163028]">
            Message
            <textarea
              required
              minLength={5}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={5}
              className={`${field} h-auto py-2.5 leading-relaxed`}
            />
          </label>
          {error ? (
            <p role="alert" className="mt-3 font-sans text-[14px] text-[#8A3B2A]">
              {error}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={saving}
            className="mt-4 h-11 rounded-[8px] bg-[#1A3324] px-5 font-sans text-[15px] font-semibold text-white disabled:opacity-60"
          >
            {saving ? "Sending…" : "Send request"}
          </button>
        </form>

        <div className="mt-8 max-w-xl">
          <h2 className="font-serif text-[1.6rem] text-[#163028]">Your requests</h2>
          {tickets.length === 0 ? (
            <p className="mt-2 font-sans text-[15px] text-[#5C6B62]">You have not sent a request yet.</p>
          ) : (
            <ul className="mt-3 flex flex-col gap-3">
              {tickets.map((ticket) => (
                <li key={ticket.id} className="rounded-[12px] bg-white px-4 py-3">
                  <p className="font-sans text-[14px] font-semibold text-[#163028]">
                    {ticket.issueType}
                    {ticket.orderId ? ` · ${ticket.orderId}` : ""} · {ticket.status}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap font-sans text-[14px] text-[#3A4F46]">{ticket.message}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
