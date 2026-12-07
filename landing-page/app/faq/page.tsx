import type { Metadata } from "next";
import FaqRoute from "@/routes/faq";
import { loadPageChrome } from "@/lib/bilva-landing-chrome-server";

export const metadata: Metadata = {
  title: "FAQs | Sri Bilva Jewels",
  description:
    "Find answers about Bilva orders, delivery, product authenticity, pricing, returns, gifting and your account.",
};

export default async function FaqPage() {
  const { rich, global } = await loadPageChrome("faq");
  return <FaqRoute nav={global.nav} footer={global.footer} rich={rich} />;
}
