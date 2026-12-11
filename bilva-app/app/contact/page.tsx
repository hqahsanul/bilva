import type { Metadata } from "next";
import ContactRoute from "@/routes/contact";
import { loadPageChrome } from "@/lib/bilva-landing-chrome-server";

export const metadata: Metadata = {
  title: "Contact | Sri Bilva Jewels",
  description:
    "Reach Sri Bilva Jewels for product guidance, certification & documentation, gifting enquiries, and order assistance.",
};

export default async function ContactPage() {
  const { rich, global } = await loadPageChrome("contact");
  return <ContactRoute nav={global.nav} footer={global.footer} rich={rich} />;
}
