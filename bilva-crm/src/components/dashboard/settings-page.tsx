"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { CrmListPage } from "@/components/dashboard/crm-list-page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getSettings, updateSettings, type CrmSettings } from "@/lib/crm-api";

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
