import { BilvaNavbar } from "@/components/bilva/bilva-navbar";
import { BilvaFooter } from "@/components/bilva/bilva-footer";
import { BilvaMyAccountPage } from "@/components/bilva/account/bilva-my-account-page";
import { RequireCustomer } from "@/components/bilva/account/require-customer";
import { loadCommerceChrome } from "@/lib/bilva-landing-chrome-server";

export default async function MyAccountRoute() {
  const { chrome, global } = await loadCommerceChrome("my-account");
  return (
    <main className="bilva-page">
      <BilvaNavbar data={global.nav ?? undefined} />
      <RequireCustomer>
        <BilvaMyAccountPage chrome={chrome} />
      </RequireCustomer>
      <BilvaFooter showPreFooterCta={false} data={global.footer ?? undefined} />
    </main>
  );
}
