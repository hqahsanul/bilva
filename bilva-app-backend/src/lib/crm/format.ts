/** Indian grouping for INR amounts without the ₹ symbol (e.g. 1,22,340). */
export function formatInrAmount(amount: number): string {
  const rounded = Math.round(amount);
  const negative = rounded < 0;
  const abs = Math.abs(rounded).toString();
  const lastThree = abs.slice(-3);
  const other = abs.slice(0, -3);
  const grouped = other
    ? `${other.replace(/\B(?=(\d{2})+(?!\d))/g, ",")},${lastThree}`
    : lastThree;
  return negative ? `-${grouped}` : grouped;
}

export function formatInr(amount: number): string {
  return `₹${formatInrAmount(amount)}`;
}

/** Compact revenue label like ₹2.46L for dashboard KPIs. */
export function formatInrCompact(amount: number): string {
  const abs = Math.abs(amount);
  if (abs >= 10000000) {
    const cr = amount / 10000000;
    return `₹${cr.toFixed(cr >= 10 ? 0 : 2).replace(/\.00$/, "")}Cr`;
  }
  if (abs >= 100000) {
    const lakh = amount / 100000;
    return `₹${lakh.toFixed(lakh >= 10 ? 0 : 2).replace(/\.00$/, "")}L`;
  }
  return formatInr(amount);
}

const IST = "Asia/Kolkata";

export function formatIstDate(date: Date | string | number): string {
  const d = date instanceof Date ? date : new Date(date);
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: IST,
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(d);
}

export function formatIstDateTime(date: Date | string | number): string {
  const d = date instanceof Date ? date : new Date(date);
  const datePart = formatIstDate(d);
  const timePart = new Intl.DateTimeFormat("en-US", {
    timeZone: IST,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(d);
  return `${datePart}, ${timePart}`;
}

export function formatIstChartDay(date: Date | string | number): string {
  const d = date instanceof Date ? date : new Date(date);
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: IST,
    day: "numeric",
    month: "short",
  }).format(d);
}

/** Start of calendar day in IST as a UTC Date. */
export function startOfIstDay(date = new Date()): Date {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: IST,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const year = Number(parts.find((p) => p.type === "year")?.value);
  const month = Number(parts.find((p) => p.type === "month")?.value);
  const day = Number(parts.find((p) => p.type === "day")?.value);
  // IST is UTC+5:30
  return new Date(Date.UTC(year, month - 1, day, -5, -30, 0, 0));
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000);
}

export type Tone = "ok" | "warn" | "bad";

export function paymentTone(status: string): Tone {
  switch (status) {
    case "Paid":
      return "ok";
    case "Pending":
      return "warn";
    case "Failed":
      return "bad";
    default:
      return "warn";
  }
}

export function fulfilmentTone(status: string): Tone {
  switch (status) {
    case "Delivered":
    case "Shipped":
    case "Packed":
      return "ok";
    case "New":
    case "Packing":
    case "Ready to pack":
    case "Ready to ship":
      return "warn";
    default:
      return "warn";
  }
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function splitProductName(name: string): string[] {
  const parts = name.trim().split(/\s+/);
  if (parts.length <= 2) return [name];
  const mid = Math.ceil(parts.length / 2);
  return [parts.slice(0, mid).join(" "), parts.slice(mid).join(" ")];
}

export function csvEscape(value: string | number | boolean | null | undefined): string {
  const raw = value == null ? "" : String(value);
  if (/[",\n\r]/.test(raw)) return `"${raw.replace(/"/g, '""')}"`;
  return raw;
}
