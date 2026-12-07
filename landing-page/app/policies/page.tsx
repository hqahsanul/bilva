import type { Metadata } from "next";
import PoliciesRoute from "@/routes/policies";
import { loadPageChrome } from "@/lib/bilva-landing-chrome-server";

export const metadata: Metadata = {
  title: "Shipping & insurance | Bilva Policies | Sri Bilva Jewels",
  description:
    "Review Sri Bilva Jewels policies covering shipping, Bilva-covered delivery insurance, returns, privacy, terms of use, and support.",
};

export default async function PoliciesPage() {
  const { rich, global } = await loadPageChrome("policies");
  return <PoliciesRoute nav={global.nav} footer={global.footer} rich={rich} />;
}
