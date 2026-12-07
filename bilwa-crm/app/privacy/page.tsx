import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";

export const metadata: Metadata = { title: "Privacy Policy | Bilva" };

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      intro="Bilva is an admin platform for authorised team operations. This policy explains what we collect, why we use it, who we share it with, and the choices available to you."
      sections={[
        {
          title: "1. What Bilva does",
          body: (
            <p>
              Bilva provides secure admin access for team members to manage business operations, permissions, and
              related workspace activity. Access is limited to authorised users.
            </p>
          ),
        },
        {
          title: "2. Information we collect",
          body: (
            <p>
              We collect your email and authentication data; role and permission settings; operational records you
              create in the workspace; log events, IP address, browser type, and cookies; and limited billing details
              such as name, email, billing country, subscription status, and transaction reference when payments apply.
            </p>
          ),
        },
        {
          title: "3. How we use information",
          body: (
            <p>
              We use information to provide and secure Bilva, authenticate users, enforce permissions, send service
              notifications, save preferences, process payments where applicable, provide support, prevent fraud and
              abuse, and understand product usage through aggregated analytics.
            </p>
          ),
        },
        {
          title: "4. Who we share information with",
          body: (
            <p>
              We share information with providers for hosting, databases, email, analytics, and payment processing when
              used. We may disclose information when required by law, to protect rights and safety, or during a business
              transfer. We do not sell personal information.
            </p>
          ),
        },
        {
          title: "5. Retention",
          body: (
            <p>
              Account data is kept while active, then deleted within 30 days of account deletion except where required
              for legal, fraud-prevention, or dispute reasons. Billing records are retained as required by tax and
              accounting laws.
            </p>
          ),
        },
        {
          title: "6. Security",
          body: (
            <p>
              We use access controls, encryption in transit, and operational safeguards including two-step verification
              where enabled. No system is completely risk-free.
            </p>
          ),
        },
        {
          title: "7. Cookies and analytics",
          body: (
            <p>
              We use essential cookies to keep you signed in and Bilva&apos;s first-party analytics to measure usage in
              aggregate. You can control cookies in your browser settings.
            </p>
          ),
        },
        {
          title: "8. Your rights",
          body: (
            <p>
              You may request access, correction, export, or deletion of your information, or withdraw consent where
              applicable. Email us from your account address; we will respond within 30 days.
            </p>
          ),
        },
        {
          title: "9. Children",
          body: <p>Bilva is not intended for anyone under 18, and we do not knowingly collect their information.</p>,
        },
        {
          title: "10. Changes",
          body: <p>We may update this policy as the service changes. The new version and updated date will be posted here.</p>,
        },
        {
          title: "11. Contact",
          body: <p>Privacy questions, requests, and complaints: legal@bilwa.com.</p>,
        },
      ]}
    />
  );
}