"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BILVA_SITE_SHELL_CLASS } from "@/lib/bilva-site-shell";
import { getPrintableInvoice, type PrintableInvoice } from "@/lib/bilva-account-commerce";

function inr(value: number) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(value);
}

export function BilvaInvoicePrint({ orderId }: { orderId: string }) {
  const [invoice, setInvoice] = useState<PrintableInvoice | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    void getPrintableInvoice(orderId)
      .then(setInvoice)
      .catch((err) => setError(err instanceof Error ? err.message : "Invoice not available."));
  }, [orderId]);

  const rows = invoice
    ? [
        ["Taxable value", inr(invoice.taxableValue)],
        ["CGST 1.5%", inr(invoice.cgst)],
        ["SGST 1.5%", inr(invoice.sgst)],
        ["GST", inr(invoice.gstAmount)],
      ]
    : [];

  return (
    <section className="bg-[#F7F4EE] pb-20 pt-8 print:bg-white print:py-0">
      <div className={`${BILVA_SITE_SHELL_CLASS} max-w-3xl`}>
        <div className="flex items-center justify-between print:hidden">
          <p className="font-sans text-[13px] font-medium text-[#6A736C]">
            <Link href="/my-bilva" className="hover:text-[#143028]">
              My Bilva
            </Link>
            <span className="mx-2">/</span>
            Invoice
          </p>
          <button
            type="button"
            disabled={!invoice}
            onClick={() => window.print()}
            className="h-11 rounded-[8px] bg-[#1A3324] px-5 font-sans text-[14px] font-semibold text-white disabled:opacity-50"
          >
            Print
          </button>
        </div>

        {!invoice ? (
          <div className="mt-8 rounded-[18px] bg-white p-8 font-sans text-[15px] text-[#5C6B62]">
            {error || "Loading the invoice…"}
          </div>
        ) : (
          <article className="mt-6 overflow-hidden rounded-[18px] bg-white shadow-[0_8px_30px_rgba(22,48,40,0.06)] print:mt-0 print:shadow-none">
            <header className="flex flex-wrap items-start justify-between gap-6 bg-[#1A3324] px-8 py-7 text-white">
              <div>
                <p className="font-sans text-[12px] font-semibold uppercase tracking-[0.16em] text-[#C9D4C4]">
                  Sri Bilva Jewels
                </p>
                <h1 className="mt-2 font-serif text-[2.2rem] font-medium leading-none">Tax invoice</h1>
              </div>
              <div className="text-right font-sans text-[14px] leading-relaxed text-[#E7ECDD]">
                <p className="text-[18px] font-semibold text-white">{invoice.invoiceNumber}</p>
                <p>Order {invoice.orderId}</p>
                <p>{invoice.status}</p>
              </div>
            </header>

            <div className="grid gap-6 px-8 py-7 sm:grid-cols-2">
              <div>
                <p className="font-sans text-[12px] font-semibold uppercase tracking-[0.1em] text-[#6A736C]">Billed to</p>
                <p className="mt-2 font-serif text-[1.4rem] text-[#163028]">{invoice.customerName}</p>
              </div>
              <div className="sm:text-right">
                <p className="font-sans text-[12px] font-semibold uppercase tracking-[0.1em] text-[#6A736C]">Email</p>
                <p className="mt-2 font-sans text-[15px] text-[#163028]">{invoice.emailStatus}</p>
              </div>
            </div>

            <table className="w-full border-t border-[#E7ECDD] font-sans text-[15px]">
              <tbody>
                {rows.map(([label, value]) => (
                  <tr key={label} className="border-b border-[#E7ECDD]">
                    <th className="px-8 py-3 text-left font-medium text-[#3A4F46]">{label}</th>
                    <td className="px-8 py-3 text-right text-[#163028]">{value}</td>
                  </tr>
                ))}
                <tr>
                  <th className="px-8 py-4 text-left font-serif text-[1.3rem] font-medium text-[#163028]">Total</th>
                  <td className="px-8 py-4 text-right font-serif text-[1.3rem] text-[#163028]">{inr(invoice.total)}</td>
                </tr>
              </tbody>
            </table>

            <footer className="grid items-center gap-6 border-t border-[#E7ECDD] px-8 py-7 sm:grid-cols-[8.5rem_minmax(0,1fr)]">
              <div
                aria-hidden
                className="grid h-[8.5rem] w-[8.5rem] grid-cols-7 gap-1 rounded-[8px] border border-[#D7DACE] bg-[#F7F4EE] p-2"
              >
                {Array.from({ length: 49 }, (_, i) => (
                  <span key={i} className={i % 3 === 0 || i % 5 === 0 ? "bg-[#1A3324]" : "bg-transparent"} />
                ))}
              </div>
              <div>
                <p className="font-sans text-[12px] font-semibold uppercase tracking-[0.1em] text-[#6A736C]">IRN</p>
                <p className="mt-1 break-all font-sans text-[15px] font-semibold text-[#163028]">{invoice.irn}</p>
                <p className="mt-2 font-sans text-[13px] leading-relaxed text-[#5C6B62]">{invoice.qrNote}</p>
              </div>
            </footer>
          </article>
        )}
      </div>
    </section>
  );
}
