"use client";

import type { ReactNode } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** `featured` chips show by default in a menu chip group (see landing NavChipGroup). */
export type LinkRow = { label: string; href: string; featured?: boolean };

export function asString(v: unknown, fallback = ""): string {
  return typeof v === "string" ? v : fallback;
}

export function asRecord(v: unknown): Record<string, unknown> {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

export function asLink(v: unknown): LinkRow {
  const o = asRecord(v);
  const link: LinkRow = { label: asString(o["label"]), href: asString(o["href"]) };
  if (o["featured"] === true) link.featured = true;
  return link;
}

export function asLinkArray(v: unknown): LinkRow[] {
  if (!Array.isArray(v)) return [];
  return v.map(asLink);
}

export function FieldLabel({ children }: { children: ReactNode }) {
  return (
    <label className="mb-1.5 block text-[13px] font-bold text-[#3d4642]">{children}</label>
  );
}

export function Field({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("min-w-0", className)}>
      <FieldLabel>{label}</FieldLabel>
      {children}
    </div>
  );
}

export const fieldInputClass =
  "h-10 rounded-md border-[#d5dbd4] bg-white text-[14px] font-semibold text-[#1b2320] shadow-none focus-visible:ring-[#0f5a22]/25";

export function LinkRowsEditor({
  rows,
  onChange,
  addLabel = "Add link",
}: {
  rows: LinkRow[];
  onChange: (rows: LinkRow[]) => void;
  addLabel?: string;
}) {
  return (
    <div className="space-y-2.5">
      {rows.map((row, i) => (
        <div
          key={i}
          className="flex flex-wrap items-center gap-2 rounded-lg border border-[#e8ebe5] bg-[#fcfdfb] p-2.5"
        >
          <Input
            className={cn(fieldInputClass, "max-w-[180px]")}
            placeholder="Label"
            value={row.label}
            onChange={(e) => {
              const next = [...rows];
              next[i] = { ...row, label: e.target.value };
              onChange(next);
            }}
          />
          <Input
            className={cn(fieldInputClass, "min-w-[180px] flex-1")}
            placeholder="Href"
            value={row.href}
            onChange={(e) => {
              const next = [...rows];
              next[i] = { ...row, href: e.target.value };
              onChange(next);
            }}
          />
          <Button
            type="button"
            variant="outline"
            className="h-10 px-2.5"
            onClick={() => onChange(rows.filter((_, j) => j !== i))}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        className="h-9 gap-1.5 text-[13px] font-bold"
        onClick={() => onChange([...rows, { label: "", href: "" }])}
      >
        <Plus className="h-3.5 w-3.5" />
        {addLabel}
      </Button>
    </div>
  );
}
