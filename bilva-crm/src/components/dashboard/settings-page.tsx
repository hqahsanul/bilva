"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { CrmListPage } from "@/components/dashboard/crm-list-page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LoginMfaSetup } from "@/components/login/login-mfa-setup";
import {
  confirmStaffMfa,
  disableStaffMfa,
  getStaffProfile,
  startStaffMfaSetup,
  type MfaSetupPayload,
} from "@/lib/auth";
import { getSettings, updateSettings, type CrmSettings } from "@/lib/crm-api";
import "@/components/login/login-styles.css";

function AuthenticatorCard() {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [setup, setSetup] = useState<MfaSetupPayload | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getStaffProfile()
      .then((profile) => setEnabled(profile.mfaEnabled))
      .catch((err) =>
        toast.error(err instanceof Error ? err.message : "Failed to load authenticator status"),
      );
  }, []);

  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    try {
      await action();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Authenticator update failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-[8px] border border-[#dce3d8] bg-[#f7f8f5] p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-extrabold text-[#1b2320]">Authenticator</h2>
          <p className="mt-1 max-w-xl text-[13px] font-medium text-[#3d4642]">
            Sign-in uses the email code by default. Turn this on to also require an authenticator
            app. You can turn it off here at any time.
          </p>
        </div>
        <span className="rounded-full bg-white px-3 py-1 text-[12px] font-bold text-[#0f5a22]">
          {enabled == null ? "Loading" : enabled ? "On" : "Off"}
        </span>
      </div>

      {enabled === false && !setup ? (
        <Button
          type="button"
          className="mt-4 h-11 rounded-[6px] bg-[#0f5a22] px-5 text-[15px] font-bold text-white hover:bg-[#0b4a1b]"
          disabled={busy}
          onClick={() =>
            void run(async () => {
              setSetup(await startStaffMfaSetup());
              setCode("");
            })
          }
        >
          Turn on authenticator
        </Button>
      ) : null}

      {setup ? (
        <div className="mt-4 space-y-3">
          <LoginMfaSetup
            secret={setup.secret}
            otpauthUrl={setup.otpauth_url}
            title="Add Bilva Admin to your authenticator"
            text="Scan the code, then enter the 6-digit code to turn authenticator on for the next sign-in."
          />
          <Input
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            className="h-11 max-w-xs rounded-[6px] border-[#d5dbd4] bg-white text-[17px] font-extrabold tracking-[0.2em]"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            placeholder="6-digit code"
          />
          <div className="flex gap-2">
            <Button
              type="button"
              className="h-11 rounded-[6px] bg-[#0f5a22] px-5 text-[15px] font-bold text-white hover:bg-[#0b4a1b]"
              disabled={busy || code.length !== 6}
              onClick={() =>
                void run(async () => {
                  await confirmStaffMfa(code);
                  setEnabled(true);
                  setSetup(null);
                  setCode("");
                  toast.success("Authenticator is on. The next sign-in will ask for it.");
                })
              }
            >
              Confirm and turn on
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-11 rounded-[6px] px-5 text-[15px] font-bold"
              disabled={busy}
              onClick={() => {
                setSetup(null);
                setCode("");
              }}
            >
              Cancel
            </Button>
          </div>
        </div>
      ) : null}

      {enabled ? (
        <div className="mt-4 space-y-3">
          <p className="text-[13px] font-medium text-[#3d4642]">
            Enter the current authenticator code to turn it off. Later sign-ins will use the email
            code only.
          </p>
          <Input
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            className="h-11 max-w-xs rounded-[6px] border-[#d5dbd4] bg-white text-[17px] font-extrabold tracking-[0.2em]"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            placeholder="Current code"
          />
          <Button
            type="button"
            variant="outline"
            className="h-11 rounded-[6px] px-5 text-[15px] font-bold"
            disabled={busy || code.length !== 6}
            onClick={() =>
              void run(async () => {
                await disableStaffMfa(code);
                setEnabled(false);
                setCode("");
                toast.success("Authenticator is off.");
              })
            }
          >
            Turn off authenticator
          </Button>
        </div>
      ) : null}
    </div>
  );
}

const EMPTY: CrmSettings = {
  name: "",
  currency: "",
  timezone: "",
  deliveryByPartner: false,
  deliveryPartnerName: "",
  deliveryWebhookSecret: "",
  deliveryStatusUrl: "",
};

export function SettingsPage() {
  const [draft, setDraft] = useState<CrmSettings>(EMPTY);
  const [saved, setSaved] = useState<CrmSettings>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setLoading(true);
    getSettings()
      .then((res) => {
        const next = { ...EMPTY, ...res };
        setDraft(next);
        setSaved(next);
      })
      .catch((err) => toast.error(err instanceof Error ? err.message : "Failed to load settings"))
      .finally(() => setLoading(false));
  }, []);

  const dirty =
    draft.name.trim() !== saved.name ||
    draft.currency.trim() !== saved.currency ||
    draft.timezone.trim() !== saved.timezone ||
    draft.deliveryByPartner !== saved.deliveryByPartner ||
    draft.deliveryPartnerName.trim() !== saved.deliveryPartnerName ||
    draft.deliveryWebhookSecret.trim() !== saved.deliveryWebhookSecret ||
    draft.deliveryStatusUrl.trim() !== saved.deliveryStatusUrl;

  async function onSave() {
    const next: CrmSettings = {
      name: draft.name.trim(),
      currency: draft.currency.trim(),
      timezone: draft.timezone.trim(),
      deliveryByPartner: draft.deliveryByPartner,
      deliveryPartnerName: draft.deliveryPartnerName.trim(),
      deliveryWebhookSecret: draft.deliveryWebhookSecret.trim(),
      deliveryStatusUrl: draft.deliveryStatusUrl.trim(),
    };
    if (!next.name || !next.currency || !next.timezone) {
      toast.error("Brand, currency, and timezone are required");
      return;
    }
    if (next.deliveryByPartner && !next.deliveryPartnerName) {
      toast.error("Enter the delivery partner name");
      return;
    }
    setSaving(true);
    try {
      const res = await updateSettings(next);
      setDraft(res);
      setSaved(res);
      toast.success("Settings saved");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <CrmListPage title="Settings" subtitle="Workspace configuration">
      {loading ? (
        <p className="py-10 text-center text-[15px] font-semibold text-[#3d4642]">Loading…</p>
      ) : (
        <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-[8px] border border-[#dce3d8] bg-[#f7f8f5] p-4">
              <label className="mb-1.5 block text-[13px] font-bold text-[#3d4642]">Brand</label>
              <Input
                className="h-11 rounded-[6px] border-[#d5dbd4] bg-white text-[17px] font-extrabold text-[#1b2320]"
                value={draft.name}
                onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
              />
            </div>
            <div className="rounded-[8px] border border-[#dce3d8] bg-[#f7f8f5] p-4">
              <label className="mb-1.5 block text-[13px] font-bold text-[#3d4642]">Currency</label>
              <Input
                className="h-11 rounded-[6px] border-[#d5dbd4] bg-white text-[17px] font-extrabold text-[#1b2320]"
                value={draft.currency}
                onChange={(e) => setDraft((d) => ({ ...d, currency: e.target.value }))}
              />
            </div>
            <div className="rounded-[8px] border border-[#dce3d8] bg-[#f7f8f5] p-4">
              <label className="mb-1.5 block text-[13px] font-bold text-[#3d4642]">Timezone</label>
              <Input
                className="h-11 rounded-[6px] border-[#d5dbd4] bg-white text-[17px] font-extrabold text-[#1b2320]"
                value={draft.timezone}
                onChange={(e) => setDraft((d) => ({ ...d, timezone: e.target.value }))}
              />
            </div>
          </div>

          <div className="rounded-[8px] border border-[#dce3d8] bg-[#f7f8f5] p-4">
            <label className="flex items-start gap-3">
              <input
                type="checkbox"
                className="mt-1 h-4 w-4 accent-[#0f5a22]"
                checked={draft.deliveryByPartner}
                onChange={(e) => setDraft((d) => ({ ...d, deliveryByPartner: e.target.checked }))}
              />
              <span>
                <span className="block text-[15px] font-extrabold text-[#1b2320]">
                  Orders will be delivered by our delivery partner
                </span>
                <span className="mt-1 block text-[13px] font-medium text-[#3d4642]">
                  Configure a webhook secret or trusted status URL. Without either, orders use
                  manual delivery.
                </span>
              </span>
            </label>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-[13px] font-bold text-[#3d4642]">
                  Partner name
                </label>
                <Input
                  className="h-11 rounded-[6px] border-[#d5dbd4] bg-white text-[15px] font-semibold"
                  value={draft.deliveryPartnerName}
                  onChange={(e) => setDraft((d) => ({ ...d, deliveryPartnerName: e.target.value }))}
                  placeholder="Delivery partner"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-[13px] font-bold text-[#3d4642]">
                  Status URL
                </label>
                <Input
                  className="h-11 rounded-[6px] border-[#d5dbd4] bg-white text-[15px] font-semibold"
                  value={draft.deliveryStatusUrl}
                  onChange={(e) => setDraft((d) => ({ ...d, deliveryStatusUrl: e.target.value }))}
                  placeholder="https://partner.example/track"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-[13px] font-bold text-[#3d4642]">
                  Webhook secret
                </label>
                <Input
                  className="h-11 rounded-[6px] border-[#d5dbd4] bg-white font-mono text-[14px] font-semibold"
                  value={draft.deliveryWebhookSecret}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, deliveryWebhookSecret: e.target.value }))
                  }
                  placeholder="Enter a new secret to rotate it. Blank keeps the existing one."
                />
                <p className="mt-1.5 text-[12.5px] font-medium text-[#3d4642]">
                  Partner posts to <span className="font-mono">/api/v1/delivery/webhook</span> with
                  header <span className="font-mono">x-bilva-delivery-secret</span> and JSON{" "}
                  <span className="font-mono">{`{ "orderId", "trackingNumber", "status" }`}</span>.
                </p>
              </div>
            </div>
          </div>

          <AuthenticatorCard />

          <div className="flex justify-end">
            <Button
              type="button"
              className="h-11 rounded-[6px] bg-[#0f5a22] px-5 text-[15px] font-bold text-white hover:bg-[#0b4a1b]"
              disabled={!dirty || saving}
              onClick={() => void onSave()}
            >
              {saving ? "Saving…" : "Save settings"}
            </Button>
          </div>
        </div>
      )}
    </CrmListPage>
  );
}
