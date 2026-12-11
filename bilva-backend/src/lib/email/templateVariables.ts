import { env } from "../config/env.js";

export type EmailCategory = "Campaign" | "Wallet" | "Alert" | "Account" | "Notification";

export type TemplatedEmailInput = {
  subject: string;
  preheader: string;
  category: EmailCategory;
  headline: string;
  /** HTML paragraphs — use `<p style="margin:0 0 12px;">…</p>` */
  bodyHtml: string;
  eyebrow?: string;
  detailsHtml?: string;
  alertHtml?: string;
  code?: string;
  ctaUrl?: string;
  ctaLabel?: string;
  footerNote?: string;
  settingsUrl?: string;
};

/** Every key your Resend published template must declare (with fallbacks for SHOW_* = "none"). */
export const RESEND_TEMPLATE_VARIABLE_KEYS = [
  "SUBJECT",
  "PREHEADER",
  "CATEGORY",
  "EYEBROW",
  "SHOW_EYEBROW",
  "HEADLINE",
  "BODY_HTML",
  "DETAILS_HTML",
  "SHOW_DETAILS",
  "ALERT_HTML",
  "SHOW_ALERT",
  "CODE",
  "SHOW_CODE",
  "CTA_URL",
  "CTA_LABEL",
  "SHOW_CTA",
  "FOOTER_NOTE",
  "SHOW_FOOTER_NOTE",
  "APP_URL",
  "YEAR",
  "SETTINGS_URL",
] as const;

function escapeHtml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Single key/value row for {{DETAILS_HTML}} table body. */
export function emailDetailRow(label: string, value: string) {
  return `<tr><td style="padding:8px 0;border-bottom:1px solid #e8ecf2;color:#6b7280;font-size:13px;">${escapeHtml(label)}</td><td style="padding:8px 0;border-bottom:1px solid #e8ecf2;color:#16181d;font-size:13px;font-weight:600;text-align:right;">${escapeHtml(value)}</td></tr>`;
}

export function emailBodyParagraph(text: string) {
  return `<p style="margin:0 0 12px;">${escapeHtml(text)}</p>`;
}

/** Build Resend dashboard template variables (matches resend-email-template.html). */
export function buildResendTemplateVariables(input: TemplatedEmailInput): Record<string, string> {
  const appUrl = env.APP_PUBLIC_URL.replace(/\/$/, "");
  const show = (v: unknown) => (v ? "block" : "none");

  return {
    SUBJECT: input.subject,
    PREHEADER: input.preheader,
    CATEGORY: input.category,
    EYEBROW: input.eyebrow ?? "",
    SHOW_EYEBROW: show(input.eyebrow),
    HEADLINE: input.headline,
    BODY_HTML: input.bodyHtml,
    DETAILS_HTML: input.detailsHtml ?? "",
    SHOW_DETAILS: show(input.detailsHtml),
    ALERT_HTML: input.alertHtml ?? "",
    SHOW_ALERT: show(input.alertHtml),
    CODE: input.code ?? "",
    SHOW_CODE: show(input.code),
    CTA_URL: input.ctaUrl ?? appUrl,
    CTA_LABEL: input.ctaLabel ?? "Open Bilva",
    SHOW_CTA: show(input.ctaUrl && input.ctaLabel),
    FOOTER_NOTE: input.footerNote ?? "",
    SHOW_FOOTER_NOTE: show(input.footerNote),
    APP_URL: appUrl,
    YEAR: String(new Date().getFullYear()),
  // Resend reserves UNSUBSCRIBE_URL — use SETTINGS_URL in the template instead.
    SETTINGS_URL: input.settingsUrl ?? `${appUrl}/profile`,
  };
}
