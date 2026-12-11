"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { loginRedirectPath } from "@/lib/bilva-auth-routes";
import { useCustomerSession } from "@/lib/bilva-customer-session-context";

export function RequireCustomer({ children }: { children: ReactNode }) {
  const { user, ready } = useCustomerSession();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!ready || user) return;
    router.replace(loginRedirectPath(pathname || "/my-account"));
  }, [ready, user, pathname, router]);

  if (!ready || !user) {
    return (
      <p className="px-6 py-16 text-center font-sans text-[15px] font-medium text-[#3d4642]">
        Checking your account…
      </p>
    );
  }

  return children;
}
