import { LOGIN_PATH, MY_ACCOUNT_PATH, MY_BILWA_PATH } from "@/lib/bilva-collection-routes";

/** Presence cookie only. The access token stays in local storage and is checked with the API. */
export const CUSTOMER_SESSION_COOKIE = "bilva_session";

const PROTECTED_CUSTOMER_PATHS = [MY_ACCOUNT_PATH, MY_BILWA_PATH];

export function isProtectedCustomerPath(pathname: string) {
  return PROTECTED_CUSTOMER_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

/** Local path only, so `next` cannot send someone off the site. */
export function safeReturnPath(value: string | null | undefined, fallback = MY_ACCOUNT_PATH) {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/login")) return fallback;
  return value;
}

export function loginRedirectPath(returnPath: string) {
  return `${LOGIN_PATH}?next=${encodeURIComponent(safeReturnPath(returnPath))}`;
}
