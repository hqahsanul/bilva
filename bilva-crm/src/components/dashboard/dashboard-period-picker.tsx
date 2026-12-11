"use client";

import { useMemo, useState } from "react";
import { endOfDay, format, isSameDay, startOfDay, subDays } from "date-fns";
import { Calendar as CalendarIcon, ChevronDown } from "lucide-react";
import type { DateRange } from "react-day-picker";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export type DashboardPeriod = {
  key: "today" | "last7" | "last30" | "custom";
  label: string;
  range: DateRange;
};

type DashboardPeriodPickerProps = {
  value: DashboardPeriod;
  onChange: (period: DashboardPeriod) => void;
  className?: string;
};

function rangeFor(key: "today" | "last7" | "last30", reference = new Date()): DateRange {
  const to = startOfDay(reference);
  if (key === "today") return { from: to, to };
  if (key === "last30") return { from: subDays(to, 29), to };
  return { from: subDays(to, 7), to };
}

export function createDashboardPeriod(
  key: "today" | "last7" | "last30",
  reference = new Date(),
): DashboardPeriod {
  const labels = {
    today: "Today",
    last7: "Last 7 days",
    last30: "Last 30 days",
  } as const;
  return { key, label: labels[key], range: rangeFor(key, reference) };
}

function matchesPreset(range: DateRange | undefined, key: "today" | "last7" | "last30") {
  const preset = rangeFor(key);
  if (!range?.from || !range?.to || !preset.from || !preset.to) return false;
  return isSameDay(range.from, preset.from) && isSameDay(range.to, preset.to);
}

const PRESETS: Array<{ key: "today" | "last7" | "last30"; label: string }> = [
  { key: "today", label: "Today" },
  { key: "last7", label: "Last 7 days" },
  { key: "last30", label: "Last 30 days" },
];

export function DashboardPeriodPicker({
  value,
  onChange,
  className,
}: DashboardPeriodPickerProps) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<DateRange | undefined>(value.range);

  const activePreset = useMemo(() => {
    if (matchesPreset(draft, "today")) return "today";
    if (matchesPreset(draft, "last7")) return "last7";
    if (matchesPreset(draft, "last30")) return "last30";
    return "custom";
  }, [draft]);

  function applyRange(range: DateRange | undefined, key?: DashboardPeriod["key"]) {
    if (!range?.from) {
      const fallback = createDashboardPeriod("last7");
      onChange(fallback);
      setDraft(fallback.range);
      return;
    }

    const nextRange = { from: startOfDay(range.from), to: endOfDay(range.to ?? range.from) };
    if (key && key !== "custom") {
      onChange(createDashboardPeriod(key));
      setDraft(createDashboardPeriod(key).range);
      return;
    }

    if (matchesPreset(nextRange, "today")) {
      onChange(createDashboardPeriod("today"));
    } else if (matchesPreset(nextRange, "last7")) {
      onChange(createDashboardPeriod("last7"));
    } else if (matchesPreset(nextRange, "last30")) {
      onChange(createDashboardPeriod("last30"));
    } else {
      const from = nextRange.from!;
      const to = startOfDay(nextRange.to ?? nextRange.from!);
      onChange({
        key: "custom",
        label: `${format(from, "d MMM")} – ${format(to, "d MMM yyyy")}`,
        range: { from, to },
      });
    }
    setDraft(nextRange);
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setDraft(value.range);
      }}
    >
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className={cn(
            "mt-0 h-9 w-[176px] justify-between rounded-lg border-[#cfd6d0] bg-white px-3.5 text-[14px] font-semibold text-[#1b2320] shadow-none sm:mt-2.5",
            className,
          )}
        >
          <span className="inline-flex min-w-0 items-center gap-3">
            <CalendarIcon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.7} />
            <span className="truncate">{value.label}</span>
          </span>
          <ChevronDown className="h-4 w-4 shrink-0" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-auto p-0">
        <div className="flex flex-col sm:flex-row">
          <div className="flex flex-row gap-1 border-b border-[#e3e7e0] p-2 sm:w-[148px] sm:flex-col sm:border-b-0 sm:border-r">
            {PRESETS.map((preset) => (
              <button
                key={preset.key}
                type="button"
                className={cn(
                  "rounded-md px-2.5 py-2 text-left text-[13px] font-semibold text-[#1b2320] hover:bg-[#f1f4ee]",
                  activePreset === preset.key && "bg-[#e8f2e3] text-[#0f5a22]",
                )}
                onClick={() => {
                  const next = createDashboardPeriod(preset.key);
                  setDraft(next.range);
                  onChange(next);
                  setOpen(false);
                }}
              >
                {preset.label}
              </button>
            ))}
            <button
              type="button"
              className={cn(
                "rounded-md px-2.5 py-2 text-left text-[13px] font-semibold text-[#1b2320] hover:bg-[#f1f4ee]",
                activePreset === "custom" && "bg-[#e8f2e3] text-[#0f5a22]",
              )}
              onClick={() => {
                /* Keep popover open for calendar selection */
              }}
            >
              Custom range
            </button>
          </div>
          <div>
            <Calendar
              mode="range"
              numberOfMonths={2}
              defaultMonth={draft?.from}
              selected={draft}
              onSelect={setDraft}
              className="bg-white p-3"
            />
            <div className="flex items-center justify-between border-t border-[#e3e7e0] px-3 py-2">
              <Button
                type="button"
                variant="ghost"
                className="h-8 px-2 text-[13px] font-semibold text-[#0f5a22]"
                onClick={() => {
                  const fallback = createDashboardPeriod("last7");
                  setDraft(fallback.range);
                  onChange(fallback);
                  setOpen(false);
                }}
              >
                Clear
              </Button>
              <Button
                type="button"
                className="h-8 bg-[#0f5a22] px-3 text-[13px] font-semibold text-white hover:bg-[#0b4a1b]"
                disabled={!draft?.from}
                onClick={() => {
                  applyRange(draft, activePreset === "custom" ? "custom" : activePreset);
                  setOpen(false);
                }}
              >
                Done
              </Button>
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
