"use client";

import { ChevronDown, ChevronUp, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ImageField } from "@/components/dashboard/media/image-field";
import {
  asLinkArray,
  asRecord,
  asString,
  Field,
  FieldLabel,
  fieldInputClass,
  LinkRowsEditor,
  type LinkRow,
} from "@/components/dashboard/site-content/fields";
import { cn } from "@/lib/utils";

/** Mirrors the landing page's menu shape (landing-page/src/data/bilva/navigation.ts). */
type ChipGroup = { label: string; chips: LinkRow[] };
type MenuColumn = { title: string; links?: LinkRow[]; chipGroups?: ChipGroup[] };
type MenuFeature = {
  href: string;
  imageSrc: string;
  imageAlt: string;
  eyebrow: string;
  headline: string;
  cta: string;
};
type MenuItem = {
  label: string;
  href: string;
  columns?: MenuColumn[];
  feature?: MenuFeature;
  bottomLinks?: LinkRow[];
};

const MAX_COLUMNS = 3;

function toColumn(v: unknown): MenuColumn {
  const o = asRecord(v);
  const col: MenuColumn = { title: asString(o["title"]) };
  if (Array.isArray(o["links"])) col.links = asLinkArray(o["links"]);
  if (Array.isArray(o["chipGroups"])) {
    col.chipGroups = (o["chipGroups"] as unknown[]).map((g) => {
      const r = asRecord(g);
      return { label: asString(r["label"]), chips: asLinkArray(r["chips"]) };
    });
  }
  return col;
}

function toMenuItem(v: unknown): MenuItem {
  const o = asRecord(v);
  const item: MenuItem = { label: asString(o["label"]), href: asString(o["href"]) };
  if (Array.isArray(o["columns"])) item.columns = (o["columns"] as unknown[]).map(toColumn);
  const f = asRecord(o["feature"]);
  if (Object.keys(f).length) {
    item.feature = {
      href: asString(f["href"]),
      imageSrc: asString(f["imageSrc"]),
      imageAlt: asString(f["imageAlt"]),
      eyebrow: asString(f["eyebrow"]),
      headline: asString(f["headline"]),
      cta: asString(f["cta"]),
    };
  }
  if (Array.isArray(o["bottomLinks"])) item.bottomLinks = asLinkArray(o["bottomLinks"]);
  return item;
}

function hasDropdown(item: MenuItem) {
  return !!item.columns?.length || !!item.feature;
}

function move<T>(list: T[], from: number, dir: -1 | 1): T[] {
  const to = from + dir;
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  [next[from], next[to]] = [next[to]!, next[from]!];
  return next;
}

function SmallIconButton({
  title,
  onClick,
  disabled,
  danger,
  children,
}: {
  title: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Button
      type="button"
      variant="outline"
      title={title}
      disabled={disabled}
      className={cn("h-8 w-8 p-0", danger && "text-[#8a3b2a] hover:bg-[#fdf0ec] hover:text-[#8a3b2a]")}
      onClick={onClick}
    >
      {children}
    </Button>
  );
}

function ColumnEditor({
  column,
  index,
  count,
  onChange,
  onMove,
  onRemove,
}: {
  column: MenuColumn;
  index: number;
  count: number;
  onChange: (next: MenuColumn) => void;
  onMove: (dir: -1 | 1) => void;
  onRemove: () => void;
}) {
  const isChips = !!column.chipGroups;
  return (
    <div className="rounded-lg border border-[#e8ebe5] bg-white p-3.5">
      <div className="mb-3 flex flex-wrap items-end gap-2">
        <Field label={`Column ${index + 1} title`} className="min-w-[180px] flex-1">
          <Input
            className={fieldInputClass}
            value={column.title}
            onChange={(e) => onChange({ ...column, title: e.target.value })}
          />
        </Field>
        <div className="flex overflow-hidden rounded-md border border-[#d5dbd4] text-[12px] font-bold">
          {(["links", "chips"] as const).map((kind) => {
            const active = kind === "chips" ? isChips : !isChips;
            return (
              <button
                key={kind}
                type="button"
                className={cn(
                  "h-10 px-3",
                  active ? "bg-[#0f5a22] text-white" : "bg-white text-[#3d4642] hover:bg-[#eef1ec]",
                )}
                onClick={() => {
                  if (active) return;
                  onChange(
                    kind === "chips"
                      ? { title: column.title, chipGroups: [{ label: "", chips: [] }] }
                      : { title: column.title, links: [] },
                  );
                }}
              >
                {kind === "links" ? "Links" : "Chips"}
              </button>
            );
          })}
        </div>
        <div className="flex gap-1">
          <SmallIconButton title="Move left" disabled={index === 0} onClick={() => onMove(-1)}>
            <ChevronUp className="h-3.5 w-3.5 -rotate-90" />
          </SmallIconButton>
          <SmallIconButton title="Move right" disabled={index === count - 1} onClick={() => onMove(1)}>
            <ChevronDown className="h-3.5 w-3.5 -rotate-90" />
          </SmallIconButton>
          <SmallIconButton title="Remove column" danger onClick={onRemove}>
            <Trash2 className="h-3.5 w-3.5" />
          </SmallIconButton>
        </div>
      </div>

      {isChips ? (
        <div className="space-y-3">
          {column.chipGroups!.map((group, gi) => (
            <div key={gi} className="rounded-md border border-[#eef1ec] bg-[#fafbf8] p-2.5">
              <div className="mb-2 flex items-end gap-2">
                <Field label="Chip group label" className="flex-1">
                  <Input
                    className={fieldInputClass}
                    placeholder="e.g. Gold"
                    value={group.label}
                    onChange={(e) => {
                      const chipGroups = [...column.chipGroups!];
                      chipGroups[gi] = { ...group, label: e.target.value };
                      onChange({ ...column, chipGroups });
                    }}
                  />
                </Field>
                <SmallIconButton
                  title="Remove chip group"
                  danger
                  onClick={() =>
                    onChange({ ...column, chipGroups: column.chipGroups!.filter((_, j) => j !== gi) })
                  }
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </SmallIconButton>
              </div>
              <LinkRowsEditor
                rows={group.chips}
                addLabel="Add chip"
                onChange={(chips) => {
                  const chipGroups = [...column.chipGroups!];
                  chipGroups[gi] = { ...group, chips };
                  onChange({ ...column, chipGroups });
                }}
              />
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            className="h-9 gap-1.5 text-[13px] font-bold"
            onClick={() =>
              onChange({ ...column, chipGroups: [...column.chipGroups!, { label: "", chips: [] }] })
            }
          >
            <Plus className="h-3.5 w-3.5" />
            Add chip group
          </Button>
        </div>
      ) : (
        <LinkRowsEditor
          rows={column.links ?? []}
          onChange={(links) => onChange({ ...column, links })}
        />
      )}
    </div>
  );
}

function FeatureEditor({
  feature,
  onChange,
}: {
  feature: MenuFeature;
  onChange: (next: MenuFeature) => void;
}) {
  const set = (patch: Partial<MenuFeature>) => onChange({ ...feature, ...patch });
  return (
    <div className="grid gap-3.5 sm:grid-cols-2">
      <Field label="Image" className="sm:col-span-2">
        <ImageField
          folder="menu"
          value={feature.imageSrc}
          onChange={(imageSrc) => set({ imageSrc })}
          onAltSuggested={(imageAlt) => {
            if (!feature.imageAlt) set({ imageAlt });
          }}
        />
      </Field>
      <Field label="Image alt text" className="sm:col-span-2">
        <Input className={fieldInputClass} value={feature.imageAlt} onChange={(e) => set({ imageAlt: e.target.value })} />
      </Field>
      <Field label="Eyebrow">
        <Input className={fieldInputClass} value={feature.eyebrow} onChange={(e) => set({ eyebrow: e.target.value })} />
      </Field>
      <Field label="Link (href)">
        <Input className={fieldInputClass} value={feature.href} onChange={(e) => set({ href: e.target.value })} />
      </Field>
      <Field label="Headline" className="sm:col-span-2">
        <Input className={fieldInputClass} value={feature.headline} onChange={(e) => set({ headline: e.target.value })} />
      </Field>
      <Field label="Button text">
        <Input className={fieldInputClass} value={feature.cta} onChange={(e) => set({ cta: e.target.value })} />
      </Field>
    </div>
  );
}

function MenuItemEditor({
  item,
  index,
  count,
  onChange,
  onMove,
  onRemove,
}: {
  item: MenuItem;
  index: number;
  count: number;
  onChange: (next: MenuItem) => void;
  onMove: (dir: -1 | 1) => void;
  onRemove: () => void;
}) {
  const dropdown = hasDropdown(item);
  const columns = item.columns ?? [];

  return (
    <details className="group overflow-hidden rounded-xl border border-[#dce3d8] bg-white open:shadow-[0_1px_3px_rgba(30,50,30,0.06)]">
      <summary className="flex cursor-pointer list-none items-center gap-3 bg-[#f7f8f5] px-4 py-3 [&::-webkit-details-marker]:hidden">
        <ChevronDown className="h-4 w-4 shrink-0 text-[#5a6560] transition-transform group-open:rotate-180" />
        <span className="text-[15px] font-extrabold text-[#1d3a27]">{item.label || "Untitled item"}</span>
        <span className="rounded-md bg-white px-2 py-0.5 text-[12px] font-bold text-[#5a6560] ring-1 ring-[#e3e7e0]">
          {dropdown ? `Dropdown · ${columns.length} col${columns.length === 1 ? "" : "s"}` : "Link"}
        </span>
        <span className="ml-auto flex gap-1" onClick={(e) => e.preventDefault()}>
          <SmallIconButton title="Move up" disabled={index === 0} onClick={() => onMove(-1)}>
            <ChevronUp className="h-3.5 w-3.5" />
          </SmallIconButton>
          <SmallIconButton title="Move down" disabled={index === count - 1} onClick={() => onMove(1)}>
            <ChevronDown className="h-3.5 w-3.5" />
          </SmallIconButton>
          <SmallIconButton
            title="Remove item"
            danger
            onClick={() => {
              if (window.confirm(`Remove "${item.label || "this item"}" from the menu?`)) onRemove();
            }}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </SmallIconButton>
        </span>
      </summary>

      <div className="space-y-4 p-4">
        <div className="grid gap-3.5 sm:grid-cols-2">
          <Field label="Label">
            <Input className={fieldInputClass} value={item.label} onChange={(e) => onChange({ ...item, label: e.target.value })} />
          </Field>
          <Field label="Link (href)">
            <Input className={fieldInputClass} value={item.href} onChange={(e) => onChange({ ...item, href: e.target.value })} />
          </Field>
        </div>

        {!dropdown ? (
          <Button
            type="button"
            variant="outline"
            className="h-9 gap-1.5 text-[13px] font-bold"
            onClick={() => onChange({ ...item, columns: [{ title: "", links: [] }] })}
          >
            <Plus className="h-3.5 w-3.5" />
            Turn into dropdown
          </Button>
        ) : (
          <>
            <div className="rounded-lg border border-[#e8ebe5] bg-[#fafbf8] p-3.5">
              <p className="mb-3 text-[12px] font-extrabold uppercase tracking-[0.08em] text-[#5a6560]">
                Columns ({columns.length}/{MAX_COLUMNS})
              </p>
              <div className="space-y-3">
                {columns.map((col, ci) => (
                  <ColumnEditor
                    key={ci}
                    column={col}
                    index={ci}
                    count={columns.length}
                    onChange={(next) => {
                      const nextCols = [...columns];
                      nextCols[ci] = next;
                      onChange({ ...item, columns: nextCols });
                    }}
                    onMove={(dir) => onChange({ ...item, columns: move(columns, ci, dir) })}
                    onRemove={() => onChange({ ...item, columns: columns.filter((_, j) => j !== ci) })}
                  />
                ))}
              </div>
              {columns.length < MAX_COLUMNS ? (
                <Button
                  type="button"
                  variant="outline"
                  className="mt-3 h-9 gap-1.5 text-[13px] font-bold"
                  onClick={() => onChange({ ...item, columns: [...columns, { title: "", links: [] }] })}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add column
                </Button>
              ) : null}
            </div>

            <div className="rounded-lg border border-[#e8ebe5] bg-[#fafbf8] p-3.5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <p className="text-[12px] font-extrabold uppercase tracking-[0.08em] text-[#5a6560]">
                  Feature card
                </p>
                {item.feature ? (
                  <Button
                    type="button"
                    variant="outline"
                    className="h-8 px-3 text-[12px] font-bold"
                    onClick={() => {
                      const { feature: _removed, ...rest } = item;
                      onChange(rest);
                    }}
                  >
                    Remove card
                  </Button>
                ) : null}
              </div>
              {item.feature ? (
                <FeatureEditor feature={item.feature} onChange={(feature) => onChange({ ...item, feature })} />
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  className="h-9 gap-1.5 text-[13px] font-bold"
                  onClick={() =>
                    onChange({
                      ...item,
                      feature: { href: item.href, imageSrc: "", imageAlt: "", eyebrow: "", headline: "", cta: "" },
                    })
                  }
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add feature card
                </Button>
              )}
            </div>

            <div>
              <FieldLabel>Bottom links</FieldLabel>
              <LinkRowsEditor
                rows={item.bottomLinks ?? []}
                onChange={(bottomLinks) => onChange({ ...item, bottomLinks })}
              />
            </div>

            <Button
              type="button"
              variant="outline"
              className="h-9 text-[13px] font-bold"
              onClick={() => {
                if (window.confirm("Remove the dropdown and keep this as a plain link?")) {
                  onChange({ label: item.label, href: item.href });
                }
              }}
            >
              Make plain link
            </Button>
          </>
        )}
      </div>
    </details>
  );
}

export function NavMenuEditor({
  payload,
  onChange,
}: {
  payload: Record<string, unknown>;
  onChange: (next: Record<string, unknown>) => void;
}) {
  const hasMenu = Array.isArray(payload["menu"]);
  const menu = hasMenu ? (payload["menu"] as unknown[]).map(toMenuItem) : [];
  const legacyLinks = asLinkArray(payload["primaryLinks"]);
  const setMenu = (next: MenuItem[]) => onChange({ ...payload, menu: next });

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Brand label">
          <Input
            className={fieldInputClass}
            value={asString(payload["brandLabel"])}
            onChange={(e) => onChange({ ...payload, brandLabel: e.target.value })}
          />
        </Field>
        <Field label="Brand href">
          <Input
            className={fieldInputClass}
            value={asString(payload["brandHref"])}
            onChange={(e) => onChange({ ...payload, brandHref: e.target.value })}
          />
        </Field>
        <Field label="Announcement bar" className="sm:col-span-2">
          <Input
            className={fieldInputClass}
            value={asString(payload["announcement"])}
            onChange={(e) => onChange({ ...payload, announcement: e.target.value })}
          />
        </Field>
      </div>

      <div>
        <FieldLabel>Menu</FieldLabel>
        {!hasMenu ? (
          <div className="rounded-lg border border-dashed border-[#cfd6cb] bg-[#fafbf8] p-4 text-[14px] font-medium text-[#3d4642]">
            This menu only has simple links, so the site shows its built-in dropdowns.
            <Button
              type="button"
              className="ml-3 h-9 bg-[#0f5a22] px-3 text-[13px] font-bold text-white hover:bg-[#0b4a1b]"
              onClick={() => setMenu(legacyLinks.map((l) => ({ label: l.label, href: l.href })))}
            >
              Edit as full menu
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            {menu.map((item, i) => (
              <MenuItemEditor
                key={i}
                item={item}
                index={i}
                count={menu.length}
                onChange={(next) => {
                  const nextMenu = [...menu];
                  nextMenu[i] = next;
                  setMenu(nextMenu);
                }}
                onMove={(dir) => setMenu(move(menu, i, dir))}
                onRemove={() => setMenu(menu.filter((_, j) => j !== i))}
              />
            ))}
            <Button
              type="button"
              variant="outline"
              className="h-10 gap-1.5 text-[14px] font-bold"
              onClick={() => setMenu([...menu, { label: "", href: "/" }])}
            >
              <Plus className="h-4 w-4" />
              Add menu item
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
