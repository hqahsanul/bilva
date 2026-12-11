import { BilvaNavbar } from "@/components/bilva/bilva-navbar";
import { BilvaFooter } from "@/components/bilva/bilva-footer";
import { BilvaCheckoutPage } from "@/components/bilva/checkout/bilva-checkout-page";
import { loadCommerceChrome } from "@/lib/bilva-landing-chrome-server";

export default async function CheckoutRoute() {
  const { chrome, global } = await loadCommerceChrome("checkout");
  return (
    <main className="bilva-page">
      <BilvaNavbar data={global.nav ?? undefined} />
      <BilvaCheckoutPage chrome={chrome} />
      <BilvaFooter showPreFooterCta={false} data={global.footer ?? undefined} />
    </main>
  );
}
