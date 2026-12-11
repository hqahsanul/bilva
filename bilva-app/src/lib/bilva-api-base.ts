const PUBLIC_API_BASE =
  process.env["NEXT_PUBLIC_API_URL"]?.replace(/\/$/, "") ||
  "http://localhost:8410/api/v1";

/** Server renders inside Docker can't reach the browser-facing URL, so prefer API_INTERNAL_URL there. */
export function apiBase() {
  if (typeof window === "undefined") {
    const internal = process.env["API_INTERNAL_URL"]?.replace(/\/$/, "");
    if (internal) return internal;
  }
  return PUBLIC_API_BASE;
}
