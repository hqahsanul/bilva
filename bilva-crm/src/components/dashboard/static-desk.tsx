"use client";

import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { CrmListPage } from "@/components/dashboard/crm-list-page";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import {
  checkShipping,
  createApproval,
  createCampaign,
  createGiftCard,
  createQuote,
  decideApproval,
  listApprovals,
  listCampaigns,
  listCouriers,
  listInsights,
  listProduction,
  listQuotes,
  listRewardsDesk,
  listVaultDesk,
  patchProduction,
  patchQuote,
  sendCampaign,
  type CrmApproval,
  type CrmCampaign,
  type CrmJob,
  type CrmQuote,
} from "@/lib/crm-api";

const input =
  "h-11 w-full rounded-[10px] border border-[#c5cfc6] bg-white px-3.5 text-[14px] font-medium text-[#1b2320] shadow-[0_1px_2px_rgba(22,48,40,0.05)] outline-none transition-[border-color,box-shadow] placeholder:font-normal placeholder:text-[#8b968e] hover:border-[#9aab9e] focus:border-[#0f5a22] focus:ring-2 focus:ring-[#0f5a22]/15";

function DeskSelect({
  value,
  onChange,
  options,
  compact = false,
}: {
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  compact?: boolean;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger
        className={cn(
          "w-full rounded-[10px] border-[#c5cfc6] bg-white font-medium text-[#1b2320] shadow-[0_1px_2px_rgba(22,48,40,0.05)] hover:border-[#9aab9e] focus:ring-2 focus:ring-[#0f5a22]/15 data-[state=open]:border-[#0f5a22]",
          compact ? "h-9 px-3 text-[13px]" : "h-11 px-3.5 text-[14px]",
        )}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="rounded-[10px] border-[#c5cfc6] bg-white p-1 shadow-[0_8px_24px_rgba(22,48,40,0.12)]">
        {options.map((option) => (
          <SelectItem
            key={option.value}
            value={option.value}
            className="cursor-pointer rounded-[8px] py-2 pr-8 text-[14px] font-medium text-[#1b2320] focus:bg-[#eef4ea] focus:text-[#0f5a22]"
          >
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
const label = "block text-[12px] font-bold uppercase tracking-[0.06em] text-[#5c6b62]";
const head = "bg-[#f1f2ef] font-extrabold text-[#1b2320]";

function note(err: unknown, fallback: string) {
  toast.error(err instanceof Error ? err.message : fallback);
}

function Panel({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="mb-6 rounded-[12px] border border-[#e3e7e0] bg-[#f7f8f4] p-4 sm:p-5">
      <h2 className="text-[16px] font-extrabold text-[#1b2320]">{title}</h2>
      {hint ? <p className="mt-1 text-[13px] leading-relaxed text-[#3d4642]">{hint}</p> : null}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Field({ children, text }: { children: ReactNode; text: string }) {
  return (
    <label className={label}>
      {text}
      <span className="mt-1.5 block font-medium normal-case tracking-normal">{children}</span>
    </label>
  );
}

function Pill({ children, tone }: { children: ReactNode; tone: "green" | "amber" | "red" | "slate" }) {
  const tones = {
    green: "bg-[#dff0d4] text-[#0b3d17]",
    amber: "bg-[#f6edd4] text-[#6b4e12]",
    red: "bg-[#f8e4de] text-[#8a3b2a]",
    slate: "bg-[#eef1ee] text-[#3d4642]",
  };
  return <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[12px] font-bold ${tones[tone]}`}>{children}</span>;
}

function toneFor(status: string): "green" | "amber" | "red" | "slate" {
  if (["Approved", "Accepted", "Sent", "Packed", "Ready", "Verified (static)"].includes(status)) return "green";
  if (["Rejected"].includes(status)) return "red";
  if (["Pending", "Draft", "Queued", "In production"].includes(status)) return "amber";
  return "slate";
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="py-8 text-center text-sm text-[#3d4642]">{children}</p>;
}

function Heads({ labels }: { labels: string[] }) {
  return (
    <TableHeader>
      <TableRow>
        {labels.map((item) => (
          <TableHead key={item} className={head}>
            {item}
          </TableHead>
        ))}
      </TableRow>
    </TableHeader>
  );
}

const primary = "h-11 bg-[#0f5a22] px-5 text-white hover:bg-[#0c4a1c]";

export function VaultDeskPage() {
  const [accounts, setAccounts] = useState<{ id: string; customer: string; balanceGrams: number }[]>([]);
  const [txns, setTxns] = useState<{ id: string; type: string; grams: number; amount: number }[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    void listVaultDesk()
      .then((res) => {
        setAccounts(res.accounts);
        setTxns(res.transactions);
      })
      .catch((err) => note(err, "Could not load the vault"))
      .finally(() => setLoading(false));
  }, []);
  const grams = accounts.reduce((sum, row) => sum + row.balanceGrams, 0);
  return (
    <CrmListPage title="Gold Vault" subtitle="Customer balances and the latest sample-ledger movements.">
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        {[
          ["Accounts", String(accounts.length)],
          ["Gold held", `${Math.round(grams * 1000) / 1000} g`],
          ["Movements", String(txns.length)],
        ].map(([name, value]) => (
          <div key={name} className="rounded-[12px] bg-[#f7f8f4] px-4 py-3">
            <p className="text-[12px] font-bold uppercase tracking-[0.06em] text-[#5c6b62]">{name}</p>
            <p className="mt-1 text-[22px] font-extrabold text-[#1b2320]">{value}</p>
          </div>
        ))}
      </div>
      {loading ? (
        <Empty>Loading…</Empty>
      ) : accounts.length === 0 ? (
        <Empty>No vault balances yet. A balance appears after a customer buys gold.</Empty>
      ) : (
        <Table>
          <Heads labels={["Customer", "Balance", "Latest movement"]} />
          <TableBody>
            {accounts.map((row, index) => (
              <TableRow key={row.id}>
                <TableCell className="font-semibold">{row.customer}</TableCell>
                <TableCell>{row.balanceGrams} g</TableCell>
                <TableCell className="capitalize">
                  {index === 0 && txns[0] ? `${txns[0].type} · ${txns[0].grams} g · ₹${txns[0].amount}` : "—"}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </CrmListPage>
  );
}

export function LoyaltyDeskPage() {
  const [accounts, setAccounts] = useState<
    { id: string; customer: string; points: number; wallet: number; referralCode: string; kycStatus: string }[]
  >([]);
  const [cards, setCards] = useState<{ id: string; code: string; balance: number; active: boolean }[]>([]);
  const [code, setCode] = useState("");
  const [balance, setBalance] = useState("1000");
  const [saving, setSaving] = useState(false);

  function load() {
    return listRewardsDesk()
      .then((res) => {
        setAccounts(res.accounts);
        setCards(res.giftCards);
      })
      .catch((err) => note(err, "Could not load loyalty"));
  }
  useEffect(() => {
    void load();
  }, []);

  return (
    <CrmListPage title="Loyalty" subtitle="Points, wallets, referral codes, and gift cards issued by Bilva.">
      <Panel title="Issue a gift card" hint="The customer redeems this code into their wallet.">
        <form
          className="grid items-end gap-3 sm:grid-cols-[1fr_10rem_auto]"
          onSubmit={(e) => {
            e.preventDefault();
            setSaving(true);
            void createGiftCard({ code, balance: Number(balance) })
              .then(() => {
                setCode("");
                toast.success("Gift card saved");
                return load();
              })
              .catch((err) => note(err, "Could not save the card"))
              .finally(() => setSaving(false));
          }}
        >
          <Field text="Code">
            <input className={input} required value={code} placeholder="BILVA1000" onChange={(e) => setCode(e.target.value.toUpperCase())} />
          </Field>
          <Field text="Balance (₹)">
            <input className={input} required inputMode="decimal" value={balance} onChange={(e) => setBalance(e.target.value)} />
          </Field>
          <Button type="submit" disabled={saving} className={primary}>
            {saving ? "Saving…" : "Add card"}
          </Button>
        </form>
      </Panel>

      {accounts.length === 0 ? (
        <Empty>No reward accounts yet. One is created when a customer opens Rewards or pays an order.</Empty>
      ) : (
        <Table>
          <Heads labels={["Customer", "Points", "Wallet", "Referral", "KYC"]} />
          <TableBody>
            {accounts.map((row) => (
              <TableRow key={row.id}>
                <TableCell className="font-semibold">{row.customer}</TableCell>
                <TableCell>{row.points}</TableCell>
                <TableCell>₹{row.wallet}</TableCell>
                <TableCell>{row.referralCode}</TableCell>
                <TableCell>
                  <Pill tone={toneFor(row.kycStatus)}>{row.kycStatus}</Pill>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <h2 className="mb-3 mt-8 text-[16px] font-extrabold text-[#1b2320]">Gift cards</h2>
      {cards.length === 0 ? (
        <Empty>No gift cards yet.</Empty>
      ) : (
        <Table>
          <Heads labels={["Code", "Balance", "Status"]} />
          <TableBody>
            {cards.map((card) => (
              <TableRow key={card.id}>
                <TableCell className="font-semibold">{card.code}</TableCell>
                <TableCell>₹{card.balance}</TableCell>
                <TableCell>
                  <Pill tone={card.active ? "green" : "slate"}>{card.active ? "Open" : "Redeemed"}</Pill>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </CrmListPage>
  );
}

export function CampaignsDeskPage() {
  const [items, setItems] = useState<CrmCampaign[]>([]);
  const [draft, setDraft] = useState({ name: "", channel: "email", audience: "All customers", message: "" });
  const [saving, setSaving] = useState(false);
  function load() {
    return listCampaigns()
      .then((res) => setItems(res.items))
      .catch((err) => note(err, "Could not load campaigns"));
  }
  useEffect(() => {
    void load();
  }, []);
  return (
    <CrmListPage title="Campaigns" subtitle="Drafts stay in Bilva. Marking one sent does not call email, SMS, or WhatsApp.">
      <Panel title="New campaign">
        <form
          className="grid gap-3 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            setSaving(true);
            void createCampaign(draft)
              .then(() => {
                setDraft({ name: "", channel: "email", audience: "All customers", message: "" });
                toast.success("Campaign saved");
                return load();
              })
              .catch((err) => note(err, "Could not save the campaign"))
              .finally(() => setSaving(false));
          }}
        >
          <Field text="Name">
            <input className={input} required placeholder="Weekend gold note" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          </Field>
          <Field text="Channel">
            <DeskSelect
              value={draft.channel}
              onChange={(channel) => setDraft({ ...draft, channel })}
              options={[
                { value: "email", label: "Email" },
                { value: "sms", label: "SMS" },
                { value: "whatsapp", label: "WhatsApp" },
              ]}
            />
          </Field>
          <Field text="Audience">
            <input className={input} required value={draft.audience} onChange={(e) => setDraft({ ...draft, audience: e.target.value })} />
          </Field>
          <Field text="Message">
            <textarea className={`${input} min-h-24 resize-y py-2.5 leading-relaxed`} required rows={3} value={draft.message} onChange={(e) => setDraft({ ...draft, message: e.target.value })} />
          </Field>
          <div className="sm:col-span-2">
            <Button type="submit" disabled={saving} className={primary}>
              {saving ? "Saving…" : "Save draft"}
            </Button>
          </div>
        </form>
      </Panel>
      {items.length === 0 ? (
        <Empty>No campaigns yet.</Empty>
      ) : (
        <Table>
          <Heads labels={["Campaign", "Channel", "Audience", "Status", ""]} />
          <TableBody>
            {items.map((row) => (
              <TableRow key={row.id}>
                <TableCell>
                  <p className="font-semibold">{row.name}</p>
                  <p className="max-w-sm text-[13px] text-[#5c6b62]">{row.message}</p>
                </TableCell>
                <TableCell className="capitalize">{row.channel}</TableCell>
                <TableCell>{row.audience}</TableCell>
                <TableCell>
                  <Pill tone={toneFor(row.status)}>{row.status}{row.sentCount ? ` · ${row.sentCount}` : ""}</Pill>
                </TableCell>
                <TableCell>
                  {row.status === "Draft" ? (
                    <Button
                      type="button"
                      variant="outline"
                      className="h-9"
                      onClick={() =>
                        void sendCampaign(row.id)
                          .then(() => {
                            toast.success("Marked sent");
                            return load();
                          })
                          .catch((err) => note(err, "Could not update the campaign"))
                      }
                    >
                      Mark sent
                    </Button>
                  ) : null}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </CrmListPage>
  );
}

export function QuotesDeskPage() {
  const [items, setItems] = useState<CrmQuote[]>([]);
  const [draft, setDraft] = useState({ companyName: "", contactName: "", email: "", quantity: "10", quoteValue: "25000", recipients: "" });
  const [saving, setSaving] = useState(false);
  function load() {
    return listQuotes().then((res) => setItems(res.items)).catch((err) => note(err, "Could not load quotes"));
  }
  useEffect(() => {
    void load();
  }, []);
  return (
    <CrmListPage title="Quotes" subtitle="Corporate quotes and recipient lists. No courier is booked from here.">
      <Panel title="New quote" hint="One recipient per line: name, city, PIN.">
        <form
          className="grid gap-3 sm:grid-cols-3"
          onSubmit={(e) => {
            e.preventDefault();
            const recipients = draft.recipients
              .split("\n")
              .map((line) => line.split(",").map((part) => part.trim()))
              .filter((parts) => parts.length >= 3)
              .map(([name, city, pin]) => ({ name, city, pin }));
            setSaving(true);
            void createQuote({
              companyName: draft.companyName,
              contactName: draft.contactName,
              email: draft.email,
              quantity: Number(draft.quantity),
              quoteValue: Number(draft.quoteValue),
              recipients,
            })
              .then(() => {
                toast.success("Quote saved");
                setDraft({ companyName: "", contactName: "", email: "", quantity: "10", quoteValue: "25000", recipients: "" });
                return load();
              })
              .catch((err) => note(err, "Could not save the quote"))
              .finally(() => setSaving(false));
          }}
        >
          <Field text="Company">
            <input className={input} required value={draft.companyName} onChange={(e) => setDraft({ ...draft, companyName: e.target.value })} />
          </Field>
          <Field text="Contact">
            <input className={input} required value={draft.contactName} onChange={(e) => setDraft({ ...draft, contactName: e.target.value })} />
          </Field>
          <Field text="Email">
            <input className={input} required type="email" value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} />
          </Field>
          <Field text="Quantity">
            <input className={input} required inputMode="numeric" value={draft.quantity} onChange={(e) => setDraft({ ...draft, quantity: e.target.value })} />
          </Field>
          <Field text="Quote value (₹)">
            <input className={input} required inputMode="decimal" value={draft.quoteValue} onChange={(e) => setDraft({ ...draft, quoteValue: e.target.value })} />
          </Field>
          <Field text="Recipients">
            <textarea className={`${input} min-h-24 resize-y py-2.5 leading-relaxed`} rows={3} placeholder={"Asha Rao, Bengaluru, 560038"} value={draft.recipients} onChange={(e) => setDraft({ ...draft, recipients: e.target.value })} />
          </Field>
          <div className="sm:col-span-3">
            <Button type="submit" disabled={saving} className={primary}>
              {saving ? "Saving…" : "Save quote"}
            </Button>
          </div>
        </form>
      </Panel>
      {items.length === 0 ? (
        <Empty>No quotes yet.</Empty>
      ) : (
        <Table>
          <Heads labels={["Company", "Order", "Recipients", "Status"]} />
          <TableBody>
            {items.map((row) => (
              <TableRow key={row.id}>
                <TableCell>
                  <p className="font-semibold">{row.companyName}</p>
                  <p className="text-[13px] text-[#5c6b62]">{row.contactName}</p>
                </TableCell>
                <TableCell>
                  {row.quantity} pieces
                  <p className="text-[13px] text-[#5c6b62]">₹{row.quoteValue}</p>
                </TableCell>
                <TableCell>{row.recipients?.length || 0}</TableCell>
                <TableCell>
                  <DeskSelect
                    compact
                    value={row.status}
                    onChange={(status) =>
                      void patchQuote(row.id, status).then(load).catch((err) => note(err, "Could not update the quote"))
                    }
                    options={["Draft", "Sent", "Accepted"].map((status) => ({ value: status, label: status }))}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </CrmListPage>
  );
}

export function ProductionDeskPage() {
  const [items, setItems] = useState<CrmJob[]>([]);
  const [loading, setLoading] = useState(true);
  function load() {
    return listProduction().then((res) => setItems(res.items)).catch((err) => note(err, "Could not load jobs"));
  }
  useEffect(() => {
    void load().finally(() => setLoading(false));
  }, []);
  return (
    <CrmListPage title="Production" subtitle="Personalisation jobs created when a gift presentation is ordered.">
      {loading ? (
        <Empty>Loading…</Empty>
      ) : items.length === 0 ? (
        <Empty>No jobs yet. One is created when checkout includes a gift presentation.</Empty>
      ) : (
        <Table>
          <Heads labels={["Order", "Presentation", "Message", "Status"]} />
          <TableBody>
            {items.map((row) => (
              <TableRow key={row.id}>
                <TableCell className="font-semibold">{row.orderId}</TableCell>
                <TableCell>{row.presentation}</TableCell>
                <TableCell className="max-w-xs whitespace-pre-wrap text-[13px] text-[#3d4642]">{row.message || "—"}</TableCell>
                <TableCell>
                  <DeskSelect
                    compact
                    value={row.status}
                    onChange={(status) =>
                      void patchProduction(row.id, status).then(load).catch((err) => note(err, "Could not update the job"))
                    }
                    options={["Queued", "In production", "Ready", "Packed"].map((status) => ({ value: status, label: status }))}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </CrmListPage>
  );
}

export function ApprovalsDeskPage() {
  const [items, setItems] = useState<CrmApproval[]>([]);
  const [title, setTitle] = useState("");
  const [detail, setDetail] = useState("");
  const [kind, setKind] = useState("price");
  const [saving, setSaving] = useState(false);
  function load() {
    return listApprovals().then((res) => setItems(res.items)).catch((err) => note(err, "Could not load approvals"));
  }
  useEffect(() => {
    void load();
  }, []);
  return (
    <CrmListPage title="Approvals" subtitle="A second person decides price, stock, and refund requests.">
      <Panel title="New request">
        <form
          className="grid gap-3 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            setSaving(true);
            void createApproval({ kind, title, detail })
              .then(() => {
                setTitle("");
                setDetail("");
                toast.success("Request submitted");
                return load();
              })
              .catch((err) => note(err, "Could not save the request"))
              .finally(() => setSaving(false));
          }}
        >
          <Field text="Type">
            <DeskSelect
              value={kind}
              onChange={setKind}
              options={[
                { value: "price", label: "Price" },
                { value: "stock", label: "Stock" },
                { value: "refund", label: "Refund" },
              ]}
            />
          </Field>
          <Field text="What needs a decision">
            <input className={input} required value={title} onChange={(e) => setTitle(e.target.value)} />
          </Field>
          <div className="sm:col-span-2">
            <Field text="Detail">
              <textarea className={`${input} min-h-20 resize-y py-2.5 leading-relaxed`} rows={2} value={detail} onChange={(e) => setDetail(e.target.value)} />
            </Field>
          </div>
          <div>
            <Button type="submit" disabled={saving} className={primary}>
              {saving ? "Submitting…" : "Submit"}
            </Button>
          </div>
        </form>
      </Panel>
      {items.length === 0 ? (
        <Empty>No requests yet.</Empty>
      ) : (
        <Table>
          <Heads labels={["Type", "Request", "Status", "Decision"]} />
          <TableBody>
            {items.map((row) => (
              <TableRow key={row.id}>
                <TableCell className="capitalize">{row.kind}</TableCell>
                <TableCell>
                  <p className="font-semibold">{row.title}</p>
                  {row.detail ? <p className="text-[13px] text-[#5c6b62]">{row.detail}</p> : null}
                </TableCell>
                <TableCell>
                  <Pill tone={toneFor(row.status)}>{row.status}</Pill>
                </TableCell>
                <TableCell>
                  {row.status === "Pending" ? (
                    <span className="flex gap-2">
                      <Button type="button" className="h-9 bg-[#0f5a22] text-white hover:bg-[#0c4a1c]" onClick={() => void decideApproval(row.id, "Approved").then(load)}>
                        Approve
                      </Button>
                      <Button type="button" variant="outline" className="h-9" onClick={() => void decideApproval(row.id, "Rejected").then(load)}>
                        Reject
                      </Button>
                    </span>
                  ) : (
                    "—"
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </CrmListPage>
  );
}

export function InsightsDeskPage() {
  const [items, setItems] = useState<{ id: string; title: string; detail: string; confidence: string }[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    void listInsights()
      .then((res) => setItems(res.items))
      .catch((err) => note(err, "Could not load insights"))
      .finally(() => setLoading(false));
  }, []);
  return (
    <CrmListPage title="Insights" subtitle="Sample cards for the desk. No model is called.">
      {loading ? (
        <Empty>Loading…</Empty>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-3">
          {items.map((item) => (
            <li key={item.id} className="flex flex-col rounded-[12px] border border-[#e3e7e0] bg-[#f7f8f4] p-5">
              <Pill tone={item.confidence === "High" ? "green" : "amber"}>{item.confidence} confidence</Pill>
              <p className="mt-3 text-[16px] font-extrabold leading-snug text-[#1b2320]">{item.title}</p>
              <p className="mt-2 text-[14px] leading-relaxed text-[#3d4642]">{item.detail}</p>
            </li>
          ))}
        </ul>
      )}
    </CrmListPage>
  );
}

export function ShippingDeskPage() {
  const [partners, setPartners] = useState<{ id: string; name: string; insured: boolean; note: string }[]>([]);
  const [pin, setPin] = useState("");
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [checking, setChecking] = useState(false);
  useEffect(() => {
    void listCouriers().then((res) => setPartners(res.items)).catch((err) => note(err, "Could not load partners"));
  }, []);
  return (
    <CrmListPage title="Shipping" subtitle="Sample partners and a PIN check. Tracking is still entered on the order.">
      <div className="mb-6 grid gap-3 md:grid-cols-3">
        {partners.map((partner) => (
          <article key={partner.id} className="rounded-[12px] border border-[#e3e7e0] p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[16px] font-extrabold text-[#1b2320]">{partner.name}</h2>
              <Pill tone={partner.insured ? "green" : "slate"}>{partner.insured ? "Insured" : "Uninsured"}</Pill>
            </div>
            <p className="mt-2 text-[13px] leading-relaxed text-[#3d4642]">{partner.note}</p>
          </article>
        ))}
      </div>
      <Panel title="Check a PIN" hint="560001 is kept unserviceable so the failure state can be reviewed.">
        <form
          className="flex flex-col gap-3 sm:flex-row sm:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            setChecking(true);
            void checkShipping(pin)
              .then((res) =>
                setResult({
                  ok: res.serviceable,
                  text: res.serviceable
                    ? `${res.pin} is serviceable with ${res.courier}, ${res.eta}.`
                    : `${res.pin} is not serviceable in the sample list.`,
                }),
              )
              .catch((err) => note(err, "Could not check the PIN"))
              .finally(() => setChecking(false));
          }}
        >
          <Field text="PIN">
            <input className={`${input} sm:w-48`} required inputMode="numeric" maxLength={6} value={pin} placeholder="560038" onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))} />
          </Field>
          <Button type="submit" disabled={checking} className={primary}>
            {checking ? "Checking…" : "Check PIN"}
          </Button>
        </form>
        {result ? (
          <p className={`mt-4 rounded-[8px] px-3 py-2 text-sm font-semibold ${result.ok ? "bg-[#dff0d4] text-[#0b3d17]" : "bg-[#f8e4de] text-[#8a3b2a]"}`}>
            {result.text}
          </p>
        ) : null}
      </Panel>
    </CrmListPage>
  );
}
