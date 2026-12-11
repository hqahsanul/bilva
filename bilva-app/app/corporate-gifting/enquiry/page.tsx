import { redirect } from "next/navigation";
import { CORPORATE_SIGNATURE_PATH } from "@/lib/bilva-collection-routes";

/** Legacy URL — enquiry form now lives on the signature page. */
export default function CorporateEnquiryRedirectPage() {
  redirect(CORPORATE_SIGNATURE_PATH);
}
