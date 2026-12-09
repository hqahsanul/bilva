import { BilvaNavbar } from "@/components/bilva/bilva-navbar";
import { BilvaFooter } from "@/components/bilva/bilva-footer";
import { BilvaWishlistPage } from "@/components/bilva/account/bilva-wishlist-page";
import { loadCommerceChrome } from "@/lib/bilva-landing-chrome-server";

export default async function WishlistRoute() {
  const { chrome, global } = await loadCommerceChrome("wishlist");
  return (
    <main className="bilva-page">
      <BilvaNavbar data={global.nav ?? undefined} />
      <BilvaWishlistPage chrome={chrome} />
      <BilvaFooter showPreFooterCta={false} data={global.footer ?? undefined} />
    </main>
  );
}
