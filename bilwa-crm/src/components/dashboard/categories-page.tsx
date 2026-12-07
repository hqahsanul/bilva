"use client";

import { useEffect, useMemo, useState } from "react";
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
  createCategory,
  listCategories,
  patchCategory,
  type CrmCategory,
} from "@/lib/crm-api";
import { cn } from "@/lib/utils";

const TOP_LEVEL = "root";

export function CategoriesPage() {
  const [items, setItems] = useState<CrmCategory[]>([]);
  const [name, setName] = useState("");
  const [parentId, setParentId] = useState(TOP_LEVEL);
  const [loading, setLoading] = useState(true);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    try {
      const res = await listCategories();
      setItems(res.items);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load categories");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  const sorted = useMemo(
    () => [...items].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)),
    [items],
  );
  const parents = useMemo(() => sorted.filter((c) => !c.parentId), [sorted]);
  const rows = useMemo(() => {
    const listed: { category: CrmCategory; depth: number }[] = [];
    const seen = new Set<string>();
    for (const parent of parents) {
      listed.push({ category: parent, depth: 0 });
      seen.add(parent.id);
      for (const child of sorted.filter((c) => c.parentId === parent.id)) {
        listed.push({ category: child, depth: 1 });
        seen.add(child.id);
      }
    }
    for (const leftover of sorted) {
      if (!seen.has(leftover.id)) listed.push({ category: leftover, depth: leftover.parentId ? 1 : 0 });
    }
    return listed;
  }, [parents, sorted]);

  const enabledCount = useMemo(() => sorted.filter((c) => c.enabled).length, [sorted]);
  const subcategoryCount = useMemo(() => sorted.filter((c) => c.parentId).length, [sorted]);

  async function onCreate() {
    if (!name.trim()) {
      toast.error("Name is required");
      return;
    }
    const under = parentId === TOP_LEVEL ? null : parentId;
    try {
      await createCategory({
        name: name.trim(),
        parentId: under,
        sortOrder: items.filter((c) => (c.parentId || null) === under).length + 1,
        enabled: true,
      });
      setName("");
      toast.success(under ? "Subcategory created" : "Category created");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Create failed");
    }
  }

  async function toggleEnabled(category: CrmCategory) {
    setTogglingId(category.id);
    try {
      await patchCategory(category.id, { enabled: !category.enabled });
      toast.success(category.enabled ? "Disabled" : "Enabled");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    } finally {
      setTogglingId(null);
    }
  }

  return (
    <CrmListPage
      title="Categories"
      subtitle={`${parents.length} categories · ${subcategoryCount} subcategories · ${enabledCount} live`}
      actions={
        <div className="flex flex-wrap gap-2">
          <Select value={parentId} onValueChange={setParentId}>
            <SelectTrigger className="h-10 w-[180px] rounded-[6px] text-[14px] font-semibold">
              <SelectValue placeholder="Parent" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={TOP_LEVEL}>Top-level category</SelectItem>
              {parents.map((parent) => (
                <SelectItem key={parent.id} value={parent.id}>
                  Under {parent.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input
            className="h-10 w-52 rounded-[6px] text-[14px] font-semibold"
            placeholder={parentId === TOP_LEVEL ? "New category" : "New subcategory"}
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void onCreate();
            }}
          />
          <Button
            type="button"
            className="h-10 gap-1.5 rounded-[6px] bg-[#0f5a22] px-4 text-[14px] font-bold text-white hover:bg-[#0b4a1b]"
            onClick={() => void onCreate()}
          >
            <Plus className="h-4 w-4" strokeWidth={2.5} />
            Add
          </Button>
        </div>
      }
    >
      {loading ? (
        <p className="py-12 text-center text-[15px] font-semibold text-[#3d4642]">Loading…</p>
      ) : rows.length === 0 ? (
        <div className="rounded-[10px] border border-dashed border-[#cfd6cb] bg-[#fafbf8] px-6 py-14 text-center">
          <p className="text-[17px] font-extrabold text-[#1b2320]">No categories yet</p>
          <p className="mt-1.5 text-[14px] font-medium text-[#3d4642]">
            Add a category, then add subcategories under it.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-[10px] border border-[#dce3d8]">
          <div className="hidden grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_120px_72px_120px] gap-3 border-b border-[#e3e7e0] bg-[#f1f2ef] px-4 py-3 text-[13px] font-extrabold uppercase tracking-[0.04em] text-[#1b2320] sm:grid">
            <span>Name</span>
            <span>Slug</span>
            <span>Type</span>
            <span>Sort</span>
            <span className="text-right">Status</span>
          </div>

          <ul className="divide-y divide-[#e8ebe5] bg-white">
            {rows.map(({ category: c, depth }) => {
              const parent = c.parentId ? items.find((item) => item.id === c.parentId) : null;
              return (
                <li
                  key={c.id}
                  className={cn(
                    "flex flex-col gap-3 px-4 py-3.5 transition-colors sm:grid sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_120px_72px_120px] sm:items-center sm:gap-3",
                    !c.enabled && "bg-[#f7f8f5]",
                    depth > 0 && "bg-[#fafbf8]",
                  )}
                >
                  <div className="min-w-0" style={{ paddingLeft: depth ? 18 : 0 }}>
                    <p className="truncate text-[15px] font-extrabold text-[#1b2320]">
                      {depth ? "↳ " : ""}
                      {c.name}
                    </p>
                    {parent ? (
                      <p className="truncate text-[12px] font-semibold text-[#5a6560]">Under {parent.name}</p>
                    ) : null}
                    {!c.enabled ? (
                      <span className="mt-1 inline-flex rounded-[5px] bg-[#fde8d0] px-1.5 py-0.5 text-[11px] font-extrabold text-[#9a5d05]">
                        Disabled
                      </span>
                    ) : null}
                  </div>
                  <p className="truncate font-mono text-[13px] font-semibold text-[#5a6560]">{c.slug}</p>
                  <p className="text-[13px] font-bold text-[#2b332f]">{c.parentId ? "Subcategory" : "Category"}</p>
                  <p className="text-[14px] font-bold text-[#2b332f]">#{c.sortOrder}</p>
                  <div className="flex items-center gap-2 sm:justify-end">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={c.enabled}
                      aria-label={`${c.name} ${c.enabled ? "enabled" : "disabled"}`}
                      disabled={togglingId === c.id}
                      onClick={() => void toggleEnabled(c)}
                      className={cn(
                        "relative h-7 w-11 shrink-0 rounded-full transition-colors disabled:opacity-50",
                        c.enabled ? "bg-[#0f5a22]" : "bg-[#b5bdb8]",
                      )}
                    >
                      <span
                        className={cn(
                          "absolute top-0.5 h-[22px] w-[22px] rounded-full bg-white shadow-sm transition-transform",
                          c.enabled ? "left-[20px]" : "left-0.5",
                        )}
                      />
                    </button>
                    <span
                      className={cn(
                        "w-8 text-[13px] font-extrabold",
                        c.enabled ? "text-[#0b3d17]" : "text-[#6b756f]",
                      )}
                    >
                      {c.enabled ? "On" : "Off"}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </CrmListPage>
  );
}
