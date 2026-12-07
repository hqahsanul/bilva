"use client";

import { Suspense } from "react";
import { BilvaNavbar } from "@/components/bilva/bilva-navbar";
import { BilvaFooter } from "@/components/bilva/bilva-footer";
import { BilvaLoginPage } from "@/components/bilva/account/bilva-login-page";

export default function LoginRoute() {
  return (
    <main className="bilva-page">
      <BilvaNavbar />
      <Suspense fallback={null}>
        <BilvaLoginPage />
      </Suspense>
      <BilvaFooter showPreFooterCta={false} />
    </main>
  );
}
