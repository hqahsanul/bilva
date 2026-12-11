import { Suspense } from "react";
import { BilvaNavbar } from "@/components/bilva/bilva-navbar";
import { BilvaFooter } from "@/components/bilva/bilva-footer";
import { BilvaLoginPage } from "@/components/bilva/account/bilva-login-page";
import { loadCommerceChrome } from "@/lib/bilva-landing-chrome-server";

export default async function LoginRoute() {
  const { chrome, global } = await loadCommerceChrome("login");
  return (
    <main className="bilva-page">
      <BilvaNavbar data={global.nav ?? undefined} />
      <Suspense fallback={null}>
        <BilvaLoginPage chrome={chrome} />
      </Suspense>
      <BilvaFooter showPreFooterCta={false} data={global.footer ?? undefined} />
    </main>
  );
}
