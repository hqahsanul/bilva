import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";

export const metadata: Metadata = { title: "Terms of Service | Bilva" };

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Service"
      intro="These terms govern your use of Bilva, an admin platform for authorised team operations."
      sections={[
        {
          title: "1. Eligibility and your account",
          body: (
            <p>
              You must be authorised by your organisation to use Bilva, at least 18, and able to form a binding
              contract. Provide accurate information, keep your credentials secure, and tell us if you suspect
              unauthorized access. You are responsible for activity under your account.
            </p>
          ),
        },
        {
          title: "2. What the service does",
          body: (
            <p>
              Bilva provides secure tools for team members to manage workspace operations subject to assigned roles and
              permissions. Features may vary by plan and organisation configuration.
            </p>
          ),
        },
        {
          title: "3. Acceptable use",
          body: (
            <p>
              You must use Bilva lawfully. Do not attempt unauthorized access, bypass permission controls, overload our
              systems, share credentials, scrape or redistribute proprietary data, or use the service for unlawful
              activity.
            </p>
          ),
        },
        {
          title: "4. Plans and billing",
          body: (
            <p>
              Paid plans renew automatically for the selected billing period until cancelled. Prices, taxes, limits, and
              features are shown at checkout. See our Refund and Cancellation Policy for cancellation details.
            </p>
          ),
        },
        {
          title: "5. Your content",
          body: (
            <p>
              Your organisation keeps ownership of records and content submitted to Bilva. You grant us a limited license
              to host and process it only as needed to operate, secure, and improve the service.
            </p>
          ),
        },
        {
          title: "6. Our rights",
          body: (
            <p>
              Bilva, including its software, design, and branding, belongs to us. These terms grant you a limited,
              non-exclusive, non-transferable right to use the service for authorised business purposes.
            </p>
          ),
        },
        {
          title: "7. Suspension and termination",
          body: (
            <p>
              You may stop using Bilva and request account deletion at any time through your administrator. We may
              suspend or terminate accounts that violate these terms or create risk, with notice where practical.
            </p>
          ),
        },
        {
          title: "8. Disclaimer",
          body: (
            <p>
              To the extent permitted by law, Bilva is provided “as is” and “as available”, without warranties including
              fitness for a particular purpose or uninterrupted operation.
            </p>
          ),
        },
        {
          title: "9. Limitation of liability",
          body: (
            <p>
              To the extent permitted by law, we are not liable for indirect, incidental, or consequential damages, or
              lost profits or data. Total liability is limited to the amount you paid during the 12 months before the
              claim.
            </p>
          ),
        },
        {
          title: "10. Changes to these terms",
          body: (
            <p>
              We may update these terms and will post the new version here with an updated date. Continued use after a
              change means you accept it.
            </p>
          ),
        },
        {
          title: "11. Contact",
          body: <p>Questions: legal@bilva.com</p>,
        },
      ]}
    />
  );
}
