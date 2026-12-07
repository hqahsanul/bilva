import { loadBilvaLandingPageProps } from "@/lib/bilva-landing-home-server";
import BilvaLandingPage from "@/routes/index";

export default async function Page() {
  const content = await loadBilvaLandingPageProps();
  return <BilvaLandingPage {...content} />;
}