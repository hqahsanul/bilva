import { NextResponse, type NextRequest } from "next/server";
import { CUSTOMER_SESSION_COOKIE, isProtectedCustomerPath, loginRedirectPath } from "@/lib/bilva-auth-routes";

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (!isProtectedCustomerPath(pathname)) return NextResponse.next();

  const signedIn = request.cookies.get(CUSTOMER_SESSION_COOKIE)?.value === "1";
  if (signedIn) return NextResponse.next();

  const login = request.nextUrl.clone();
  const target = loginRedirectPath(`${pathname}${search}`);
  const url = new URL(target, request.url);
  login.pathname = url.pathname;
  login.search = url.search;
  return NextResponse.redirect(login);
}

export const config = {
  matcher: ["/my-account", "/my-account/:path*", "/my-bilwa", "/my-bilwa/:path*"],
};
