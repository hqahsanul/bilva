"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { CrmListPage } from "@/components/dashboard/crm-list-page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getSettings, updateSettings, type CrmSettings } from "@/lib/crm-api";

const EMPTY: CrmSettings = { name: "", currency: "", timezone: "" };

export function SettingsPage() {
  const [draft, setDraft] = useState<CrmSettings>(EMPTY);
  const [saved, setSaved] = useState<CrmSettings>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setLoading(true);
    getSettings()
      .then((res) => {
        setDraft(res);
        setSaved(res);
      })
      .catch((err) => toast.error(err instanceof Error ? err.message : "Failed to load settings"))
      .finally(() => setLoading(false));
  }, []);

  const dirty =
    draft.name.trim() !== saved.name ||
    draft.currency.trim() !== saved.currency ||
    draft.timezone.trim() !== saved.timezone;

  async function onSave() {
    const next: CrmSettings = {
      name: draft.name.trim(),
      currency: draft.currency.trim(),
      timezone: draft.timezone.trim(),
    };
    if (!next.name || !next.currency || !next.timezone) {
      toast.error("Brand, currency, and timezone are required");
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
