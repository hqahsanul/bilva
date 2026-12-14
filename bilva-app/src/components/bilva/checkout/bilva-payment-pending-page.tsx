"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { getReceipt, formatInr, type Receipt } from "@/lib/bilva-account-commerce";
import { getCustomerSession, CUSTOMER_SESSION_EVENT } from "@/lib/bilva-customer-session";

export function BilvaPaymentPendingPage() {
  const id = useSearchParams().get("order") || "";
  const router = useRouter();
  const [record, setRecord] = useState<Receipt | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const order = record?.orderId === id ? record : null;
  useEffect(() => {
    let active = true;
    const owner = getCustomerSession()?.user.id;
    const reset = () => {
      if (owner === getCustomerSession()?.user.id) return;
      active = false;
      setRecord(null);
      router.replace("/my-account");
    };
    window.addEventListener(CUSTOMER_SESSION_EVENT, reset);
    window.addEventListener("storage", reset);
    if (!id) router.replace("/my-account#recent-orders");
    else
      void getReceipt(id)
        .then((r) => {
          if (active) setRecord(r);
        })
        .catch((e) => {
          if (active) setError(e.message);
        });
    return () => {
      active = false;
      window.removeEventListener(CUSTOMER_SESSION_EVENT, reset);
      window.removeEventListener("storage", reset);
    };
  }, [id, router]);
  async function update(action?: string) {
    const owner = getCustomerSession()?.user.id;
    if (!owner || busy) return;
    setBusy(true);
    setError("");
    try {
      const r = await getReceipt(id, action);
      if (owner !== getCustomerSession()?.user.id) return;
      setRecord(r);
      if (r.paymentStatus === "Paid")
        router.replace("/checkout/confirmed?order=" + encodeURIComponent(id));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update this order.");
    } finally {
      setBusy(false);
    }
  }
  const paid = order?.paymentStatus === "Paid";
  const simulated = order?.paymentMode === "simulation";
  const closed = ["Cancelled", "Returned"].includes(order?.fulfilmentStatus || "");
  const button =
    "rounded-lg border border-current px-5 py-3 text-sm font-semibold disabled:opacity-50";
  return (
    <section className="bilva-shell py-12 text-[#153d2f]">
      <Link className="print:hidden underline" href="/my-account#recent-orders">
        My orders
      </Link>
      {error && (
        <p role="alert" className="my-4 text-red-800">
          {error}
        </p>
      )}
      {!order ? (
        <p className="my-6">{error ? "Unable to display this order." : "Loading order…"}</p>
      ) : (
        <div className="mt-7 grid gap-8 lg:grid-cols-[1fr_0.8fr]">
          <div>
            <p className="text-sm uppercase tracking-widest">
              {order.orderId} · {new Date(order.createdAt).toLocaleDateString("en-IN")}
            </p>
            <h1 className="my-4 font-serif text-4xl">
              {closed
                ? order.fulfilmentStatus
                : paid
                  ? "Order confirmed"
                  : order.paymentStatus === "Failed"
                    ? "Payment failed"
                    : "Payment pending"}
            </h1>
            {simulated && (
              <p className="mb-4 rounded-xl bg-amber-50 p-4 text-amber-900">
                Test order · Simulated payment. No money has been transferred.
              </p>
            )}
            <p>
              Payment · {order.paymentStatus} · {order.paymentMethod?.toUpperCase()}{" "}
              {order.transactionRef}
            </p>
            <p>
              Delivery · {order.deliveryMode} · {order.fulfilmentStatus} {order.courierName}{" "}
              {order.trackingNumber}
            </p>
            {order.reservedUntil && (
              <p>Reserved until {new Date(order.reservedUntil).toLocaleString("en-IN")}</p>
            )}
            <div className="my-6 flex flex-wrap gap-3 print:hidden">
              {!closed && !paid && simulated && (
                <>
                  <button
                    disabled={busy}
                    className={button + " bg-[#14382c] text-white"}
                    onClick={() => update("simulate-success")}
                  >
                    Simulate successful payment
                  </button>
                  <button
                    disabled={busy}
                    className={button}
                    onClick={() => update("simulate-failure")}
                  >
                    Simulate failure
                  </button>
                </>
              )}
              {!closed && !paid && !simulated && (
                <p>Contact the store to arrange payment. Staff will confirm receipt.</p>
              )}
              <button disabled={busy} className={button} onClick={() => update()}>
                Refresh status
              </button>
              {!closed &&
                (!paid || simulated) &&
                !["Shipped", "Delivered"].includes(order.fulfilmentStatus) && (
                  <button
                    disabled={busy}
                    className={button}
                    onClick={() => {
                      if (window.confirm("Cancel this order?")) void update("cancel");
                    }}
                  >
                    Cancel order
                  </button>
                )}
              {order.fulfilmentStatus === "Delivered" &&
                (order.returnRequestedAt ? (
                  <p>Return requested</p>
                ) : (
                  <button
                    disabled={busy}
                    className={button}
                    onClick={() => update("request-return")}
                  >
                    Request return
                  </button>
                ))}
              {paid && (
                <button className={button} onClick={() => window.print()}>
                  Print receipt
                </button>
              )}
            </div>
            {Boolean(order.notifications?.length) && (
              <details className="my-4">
                <summary className="cursor-pointer font-semibold">Order updates</summary>
                {order.notifications?.map((n, i) => (
                  <p key={i} className="mt-2 text-sm">
                    {new Date(n.createdAt).toLocaleString("en-IN")} · {n.body}
                  </p>
                ))}
              </details>
            )}
            <h2 className="mb-2 mt-6 text-xl font-semibold">Deliver to</h2>
            <p>
              {order.recipient?.name} · {order.recipient?.phone}
            </p>
            <p>
              {order.shippingAddress} · {order.pin}
            </p>
            {order.billingAddress && order.billingAddress !== order.shippingAddress && (
              <p>Billing address · {order.billingAddress}</p>
            )}
          </div>
          <aside className="rounded-2xl border border-[#d7dfd7] p-7">
            <h2 className="mb-4 font-serif text-2xl">Order summary</h2>
            {order.items.map((item, i) => (
              <div key={item.sku + i} className="border-b border-[#d7dfd7] py-4">
                <p className="flex justify-between gap-3">
                  <strong>
                    {item.name} × {item.qty}
                  </strong>
                  {formatInr(item.lineTotal)}
                </p>
                <p className="mt-1 text-sm">
                  {item.sku} · {item.subtitle}
                </p>
                {item.certificates?.map(
                  (doc) =>
                    /^https?:\/\//.test(doc.url) && (
                      <a
                        key={doc.url}
                        className="block underline"
                        href={doc.url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {doc.name}
                      </a>
                    ),
                )}
              </div>
            ))}
            {order.packaging + order.insurance > 0 && (
              <p>Packaging and insurance · {formatInr(order.packaging + order.insurance)}</p>
            )}
            <p className="mt-5 flex justify-between text-xl font-semibold">
              Total <span>{formatInr(order.totalAmount)}</span>
            </p>
          </aside>
        </div>
      )}
    </section>
  );
}
