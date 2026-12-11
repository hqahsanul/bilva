"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { CrmListPage } from "@/components/dashboard/crm-list-page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  addCatalogFilterOption,
  createCatalogFilter,
  listCatalogFilters,
  patchCatalogFilter,
  patchCatalogFilterOption,
  seedCatalogFilters,
  type CatalogFilterGroup,
  type CatalogFilterOption,
} from "@/lib/crm-api";
import { cn } from "@/lib/utils";

const SURFACE_LABELS: Record<string, string> = {
  gifting: "Gifting list",
  corporate: "Corporate gifting list",
  "coins-bars": "Gold coins & bars",
  "silver-coins-bars": "Silver coins & bars",
  search: "Search / discover",
  gemstones: "Gemstones",
  rudraksh: "Rudraksh",
  "best-sellers": "Best sellers",
  signature: "Signature collection",
};

const DEFAULT_SWATCH = "#c9a227";

function optionDraftKey(groupId: string, optionId: string) {
  return `${groupId}::${optionId}`;
}

export function FiltersPage() {
  const [surface, setSurface] = useState("gifting");
  const [surfaces, setSurfaces] = useState<string[]>(Object.keys(SURFACE_LABELS));
  const [items, setItems] = useState<CatalogFilterGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [newGroupKey, setNewGroupKey] = useState("");
  const [newGroupLabel, setNewGroupLabel] = useState("");
  const [newOptionDrafts, setNewOptionDrafts] = useState<Record<string, string>>({});
  const [groupLabelDrafts, setGroupLabelDrafts] = useState<Record<string, string>>({});
  const [optionLabelDrafts, setOptionLabelDrafts] = useState<Record<string, string>>({});
  const [optionColorDrafts, setOptionColorDrafts] = useState<Record<string, string>>({});
  const [savingKey, setSavingKey] = useState<string | null>(null);

  const syncDrafts = useCallback((groups: CatalogFilterGroup[]) => {
    setGroupLabelDrafts(Object.fromEntries(groups.map((g) => [g.id, g.label])));
    setOptionLabelDrafts(
      Object.fromEntries(
        groups.flatMap((g) =>
          g.options.map((opt) => [optionDraftKey(g.id, opt.id), opt.label]),
        ),
      ),
    );
    setOptionColorDrafts(
      Object.fromEntries(
        groups.flatMap((g) =>
          g.options.map((opt) => [optionDraftKey(g.id, opt.id), opt.color ?? ""]),
        ),
      ),
    );
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listCatalogFilters(surface);
      setItems(res.items);
      syncDrafts(res.items);
      if (res.surfaces?.length) setSurfaces(res.surfaces);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load filters");
    } finally {
      setLoading(false);
    }
  }, [surface, syncDrafts]);

  useEffect(() => {
    void load();
  }, [load]);

  const sorted = useMemo(
    () => [...items].sort((a, b) => a.sortOrder - b.sortOrder || a.label.localeCompare(b.label)),
    [items],
  );

  const enabledCount = useMemo(
    () => sorted.filter((g) => g.enabled).length,
    [sorted],
  );

  async function onSeed() {
    try {
      const res = await seedCatalogFilters();
      toast.success(`Seeded ${res.created} groups (${res.skipped} already present)`);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Seed failed");
    }
  }

  async function onCreateGroup() {
    if (!newGroupKey.trim() || !newGroupLabel.trim()) {
      toast.error("Key and label are required");
      return;
    }
    try {
      await createCatalogFilter({
        surface,
        key: newGroupKey.trim(),
        label: newGroupLabel.trim(),
        sortOrder: items.length,
      });
      setNewGroupKey("");
      setNewGroupLabel("");
      toast.success("Filter group created");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Create failed");
    }
  }

  async function toggleGroup(group: CatalogFilterGroup) {
    try {
      await patchCatalogFilter(group.id, { enabled: !group.enabled });
      toast.success(group.enabled ? "Group disabled" : "Group enabled");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    }
  }

  async function saveGroupLabel(group: CatalogFilterGroup) {
    const next = (groupLabelDrafts[group.id] ?? "").trim();
    if (!next) {
      toast.error("Group label is required");
      setGroupLabelDrafts((d) => ({ ...d, [group.id]: group.label }));
      return;
    }
    if (next === group.label) return;

    setSavingKey(`group:${group.id}`);
    try {
      await patchCatalogFilter(group.id, { label: next });
      toast.success("Group saved");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    } finally {
      setSavingKey(null);
    }
  }

  async function toggleOption(group: CatalogFilterGroup, optionId: string, enabled: boolean) {
    try {
      await patchCatalogFilterOption(group.id, optionId, { enabled: !enabled });
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Option update failed");
    }
  }

  async function saveOption(group: CatalogFilterGroup, opt: CatalogFilterOption) {
    const key = optionDraftKey(group.id, opt.id);
    const next = (optionLabelDrafts[key] ?? "").trim();
    if (!next) {
      toast.error("Option label is required");
      setOptionLabelDrafts((d) => ({ ...d, [key]: opt.label }));
      return;
    }
    const color = optionColorDrafts[key] ?? "";
    const colorChanged = group.type === "color" && color !== (opt.color ?? "");
    if (next === opt.label && !colorChanged) return;

    setSavingKey(key);
    try {
      await patchCatalogFilterOption(group.id, opt.id, {
        label: next,
        ...(colorChanged ? { color: color || null } : {}),
      });
      toast.success("Option saved");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Option update failed");
    } finally {
      setSavingKey(null);
    }
  }

  async function addOption(group: CatalogFilterGroup) {
    const label = (newOptionDrafts[group.id] ?? "").trim();
    if (!label) {
      toast.error("Option label required");
      return;
    }
    try {
      await addCatalogFilterOption(group.id, {
        label,
        ...(group.type === "color" ? { color: DEFAULT_SWATCH } : {}),
      });
      setNewOptionDrafts((d) => ({ ...d, [group.id]: "" }));
      toast.success("Option added");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Add option failed");
    }
  }

  return (
    <CrmListPage
      title="Landing filters"
      subtitle="Add, edit, or disable filter groups shown on landing-page collection lists"
      actions={
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex flex-col gap-1">
            <span className="text-[12px] font-bold uppercase tracking-[0.06em] text-[#5a6560]">
              Surface
            </span>
            <Select value={surface} onValueChange={setSurface}>
              <SelectTrigger className="h-11 w-[260px] bg-white text-[15px] font-semibold">
                <SelectValue placeholder="Surface" />
              </SelectTrigger>
              <SelectContent>
                {surfaces.map((s) => (
                  <SelectItem key={s} value={s} className="text-[15px] font-medium">
                    {SURFACE_LABELS[s] ?? s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button
            type="button"
            variant="outline"
            className="h-11 px-4 text-[15px] font-bold"
            onClick={() => void onSeed()}
          >
            Seed defaults
          </Button>
        </div>
      }
    >
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3 border-b border-[#e3e7e0] pb-4">
        <div>
          <p className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#5a6560]">
            Filter groups
          </p>
          <p className="mt-1 text-[17px] font-extrabold text-[#1b2320]">
            {SURFACE_LABELS[surface] ?? surface}
            <span className="ml-2 text-[14px] font-semibold text-[#5a6560]">
              · {enabledCount} live / {sorted.length} total
            </span>
          </p>
        </div>
      </div>

      <div className="mb-5 rounded-[10px] border border-[#dce3d8] bg-[#f4f7f2] p-4">
        <p className="mb-3 text-[14px] font-extrabold text-[#1b2320]">Add filter group</p>
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="mb-1.5 block text-[13px] font-bold text-[#3d4642]">
              Group key
            </label>
            <Input
              className="h-11 w-44 text-[15px] font-semibold"
              placeholder="e.g. weight"
              value={newGroupKey}
              onChange={(e) => setNewGroupKey(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[13px] font-bold text-[#3d4642]">Label</label>
            <Input
              className="h-11 w-56 text-[15px] font-semibold"
              placeholder="e.g. Weight"
              value={newGroupLabel}
              onChange={(e) => setNewGroupLabel(e.target.value)}
            />
          </div>
          <Button
            type="button"
            className="h-11 gap-2 bg-[#0f5a22] px-5 text-[15px] font-bold text-white hover:bg-[#0b4a1b]"
            onClick={() => void onCreateGroup()}
          >
            <Plus className="h-4 w-4" strokeWidth={2.5} />
            Add group
          </Button>
        </div>
      </div>

      {loading ? (
        <p className="py-12 text-center text-[16px] font-semibold text-[#3d4642]">Loading…</p>
      ) : sorted.length === 0 ? (
        <div className="rounded-[10px] border border-dashed border-[#cfd6cb] bg-[#fafbf8] px-6 py-14 text-center">
          <p className="text-[18px] font-extrabold text-[#1b2320]">No filters yet</p>
          <p className="mt-2 text-[15px] font-medium text-[#3d4642]">
            Click <span className="font-extrabold">Seed defaults</span> or add a group above.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {sorted.map((group) => {
            const groupDraft = groupLabelDrafts[group.id] ?? group.label;
            const groupDirty = groupDraft.trim() !== group.label;
            const groupSaving = savingKey === `group:${group.id}`;

            return (
              <section
                key={group.id}
                className={cn(
                  "flex min-h-0 flex-col overflow-hidden rounded-[12px] border border-[#dce3d8] bg-white",
                  !group.enabled && "bg-[#f6f7f5] opacity-90",
                )}
              >
                <div className="border-b border-[#e8ebe5] bg-[#f7f8f5] px-4 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Input
                      value={groupDraft}
                      className="h-10 min-w-0 flex-1 border-[#d5dbd4] bg-white text-[16px] font-extrabold text-[#1b2320]"
                      onChange={(e) =>
                        setGroupLabelDrafts((d) => ({ ...d, [group.id]: e.target.value }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === "Enter") void saveGroupLabel(group);
                      }}
                    />
                    <Button
                      type="button"
                      size="sm"
                      className="h-10 bg-[#0f5a22] px-3 text-[13px] font-bold text-white hover:bg-[#0b4a1b]"
                      disabled={!groupDirty || groupSaving}
                      onClick={() => void saveGroupLabel(group)}
                    >
                      {groupSaving ? "Saving…" : "Save"}
                    </Button>
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-[#e6ebe3] px-2 py-0.5 text-[12px] font-bold text-[#3d4642]">
                      {group.key}
                    </span>
                    {!group.enabled ? (
                      <span className="rounded-md bg-[#fde8d0] px-2 py-0.5 text-[12px] font-extrabold text-[#9a5d05]">
                        Disabled
                      </span>
                    ) : (
                      <span className="rounded-md bg-[#dff0d4] px-2 py-0.5 text-[12px] font-extrabold text-[#0b3d17]">
                        Live
                      </span>
                    )}
                    <span className="text-[13px] font-semibold text-[#6b756f]">
                      {group.options.length} option{group.options.length === 1 ? "" : "s"}
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="ml-auto h-8 px-3 text-[13px] font-bold"
                      onClick={() => void toggleGroup(group)}
                    >
                      {group.enabled ? "Disable" : "Enable"}
                    </Button>
                  </div>
                </div>

                <div className="flex flex-1 flex-col gap-2 p-3.5">
                  {group.options
                    .slice()
                    .sort((a, b) => a.sortOrder - b.sortOrder)
                    .map((opt) => {
                      const key = optionDraftKey(group.id, opt.id);
                      const draft = optionLabelDrafts[key] ?? opt.label;
                      const colorDraft = optionColorDrafts[key] ?? opt.color ?? "";
                      const isSwatch = group.type === "color";
                      const dirty =
                        draft.trim() !== opt.label ||
                        (isSwatch && colorDraft !== (opt.color ?? ""));
                      const saving = savingKey === key;

                      return (
                        <div
                          key={opt.id}
                          className="flex items-center gap-2 rounded-[8px] border border-[#e8ebe5] bg-[#fcfdfb] px-2.5 py-2"
                          title={opt.id}
                        >
                          {isSwatch ? (
                            <input
                              type="color"
                              aria-label={`${opt.label} colour`}
                              value={colorDraft || DEFAULT_SWATCH}
                              className="h-9 w-10 shrink-0 cursor-pointer rounded-[6px] border border-[#d5dbd4] bg-white p-0.5"
                              onChange={(e) =>
                                setOptionColorDrafts((d) => ({ ...d, [key]: e.target.value }))
                              }
                            />
                          ) : null}
                          <Input
                            value={draft}
                            className="h-9 min-w-0 flex-1 text-[14px] font-semibold"
                            onChange={(e) =>
                              setOptionLabelDrafts((d) => ({
                                ...d,
                                [key]: e.target.value,
                              }))
                            }
                            onKeyDown={(e) => {
                              if (e.key === "Enter") void saveOption(group, opt);
                            }}
                          />
                          <Button
                            type="button"
                            size="sm"
                            className="h-9 shrink-0 rounded-[6px] bg-[#0f5a22] px-3 text-[13px] font-bold text-white hover:bg-[#0b4a1b]"
                            disabled={!dirty || saving}
                            onClick={() => void saveOption(group, opt)}
                          >
                            {saving ? "…" : "Save"}
                          </Button>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={opt.enabled}
                            aria-label={`${opt.label} ${opt.enabled ? "on" : "off"}`}
                            onClick={() => void toggleOption(group, opt.id, opt.enabled)}
                            className={cn(
                              "relative h-7 w-11 shrink-0 rounded-full transition-colors",
                              opt.enabled ? "bg-[#0f5a22]" : "bg-[#b5bdb8]",
                            )}
                          >
                            <span
                              className={cn(
                                "absolute top-0.5 h-[22px] w-[22px] rounded-full bg-white shadow-sm transition-transform",
                                opt.enabled ? "left-[20px]" : "left-0.5",
                              )}
                            />
                          </button>
                          <span
                            className={cn(
                              "w-8 shrink-0 text-[13px] font-extrabold",
                              opt.enabled ? "text-[#0b3d17]" : "text-[#6b756f]",
                            )}
                          >
                            {opt.enabled ? "On" : "Off"}
                          </span>
                        </div>
                      );
                    })}

                  <div className="mt-auto flex gap-2 border-t border-[#eef1ec] pt-3">
                    <Input
                      className="h-10 min-w-0 flex-1 text-[14px] font-semibold"
                      placeholder="New option label"
                      value={newOptionDrafts[group.id] ?? ""}
                      onChange={(e) =>
                        setNewOptionDrafts((d) => ({ ...d, [group.id]: e.target.value }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === "Enter") void addOption(group);
                      }}
                    />
                    <Button
                      type="button"
                      className="h-10 shrink-0 bg-[#e3edde] px-3 text-[13px] font-bold text-[#1d3a27] hover:bg-[#d7e6cf]"
                      onClick={() => void addOption(group)}
                    >
                      Add
                    </Button>
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      )}
    </CrmListPage>
  );
}
