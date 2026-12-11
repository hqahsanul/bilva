import type { Metadata } from "next";
import MakeItPersonalRoute from "@/routes/make-it-personal";
import { loadPageChrome } from "@/lib/bilva-landing-chrome-server";

export const metadata: Metadata = {
  title: "Make it personal | Sri Bilva Jewels",
  description:
    "Personalise your Sri Bilva Jewels gift with a velvet presentation case or premium gift box and a heartfelt gift card message.",
};

export default async function MakeItPersonalPage() {
  const { rich, global } = await loadPageChrome("make-it-personal");
  return (
    <MakeItPersonalRoute nav={global.nav} footer={global.footer} rich={rich} />
  );
}
