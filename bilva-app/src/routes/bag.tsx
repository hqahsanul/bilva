import { BilvaNavbar } from "@/components/bilva/bilva-navbar";
import { BilvaFooter } from "@/components/bilva/bilva-footer";
import { BilvaBagPage } from "@/components/bilva/bag/bilva-bag-page";
import { loadCommerceChrome } from "@/lib/bilva-landing-chrome-server";

export default async function BagRoute() {
  const { chrome, global } = await loadCommerceChrome("bag");
  return (
    <main className="bilva-page">
      <BilvaNavbar data={global.nav ?? undefined} />
      <BilvaBagPage chrome={chrome} />
      <BilvaFooter showPreFooterCta={false} data={global.footer ?? undefined} />
    </main>
  );
}
