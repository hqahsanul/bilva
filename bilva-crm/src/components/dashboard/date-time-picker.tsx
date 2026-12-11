"use client";

import { useMemo, useState } from "react";
import { format } from "date-fns";
import { Calendar as CalendarIcon, ChevronDown } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

const HOURS = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, "0"));
const MINUTES = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, "0"));

function parseLocalValue(value: string): Date | undefined {
  if (!value) return undefined;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

function toLocalValue(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function partsFromDate(date: Date) {
  const hours24 = date.getHours();
  const period = hours24 >= 12 ? "PM" : "AM";
  const hour12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const minute = Math.round(date.getMinutes() / 5) * 5;
  return {
    hour: String(hour12).padStart(2, "0"),
    minute: String(minute === 60 ? 55 : minute).padStart(2, "0"),
    period: period as "AM" | "PM",
  };
}

function applyTime(base: Date, hour: string, minute: string, period: "AM" | "PM") {
  const next = new Date(base);
  let h = Number(hour) % 12;
  if (period === "PM") h += 12;
  next.setHours(h, Number(minute), 0, 0);
  return next;
}

type DateTimePickerProps = {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
};

export function DateTimePicker({
  value,
  onChange,
  placeholder = "Select date & time",
  disabled,
  className,
}: DateTimePickerProps) {
  const [open, setOpen] = useState(false);
  const selected = useMemo(() => parseLocalValue(value), [value]);
  const time = useMemo(
    () => (selected ? partsFromDate(selected) : { hour: "12", minute: "00", period: "AM" as const }),
    [selected],
  );

  const label = selected ? format(selected, "d MMM yyyy · h:mm a") : placeholder;

  function commitDate(day: Date | undefined) {
    if (!day) {
      onChange("");
      return;
    }
    const withTime = applyTime(day, time.hour, time.minute, time.period);
    onChange(toLocalValue(withTime));
  }

  function commitTime(patch: Partial<typeof time>) {
    const base = selected ?? new Date();
    const next = {
      hour: patch.hour ?? time.hour,
      minute: patch.minute ?? time.minute,
      period: patch.period ?? time.period,
    };
    onChange(toLocalValue(applyTime(base, next.hour, next.minute, next.period)));
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          className={cn(
            "h-10 w-full justify-start gap-2 rounded-[6px] border-[#cfd6d2] bg-white px-3 text-[14px] font-semibold text-[#1b2320] shadow-none hover:bg-[#f7f8f5]",
            !selected && "text-[#6b756f]",
            className,
          )}
        >
          <CalendarIcon className="h-4 w-4 shrink-0 text-[#0f5a22]" strokeWidth={1.7} />
          <span className="truncate">{label}</span>
          <ChevronDown className="ml-auto h-4 w-4 shrink-0 opacity-60" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto rounded-[10px] border-[#dce3d8] p-0 shadow-lg">
        <div className="flex flex-col sm:flex-row">
          <Calendar
            mode="single"
            selected={selected}
            defaultMonth={selected}
            onSelect={commitDate}
            className="bg-white p-3"
          />
          <div className="flex w-full flex-col gap-3 border-t border-[#e3e7e0] p-3 sm:w-[148px] sm:border-l sm:border-t-0">
            <p className="text-[12px] font-extrabold uppercase tracking-[0.06em] text-[#5a6560]">
              Time
            </p>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-1">
              <Select value={time.hour} onValueChange={(hour) => commitTime({ hour })}>
                <SelectTrigger className="h-9 rounded-[6px] border-[#d5dbd4] text-[14px] font-semibold shadow-none">
                  <SelectValue placeholder="Hour" />
                </SelectTrigger>
                <SelectContent className="rounded-[6px]">
                  {HOURS.map((h) => (
                    <SelectItem key={h} value={h} className="font-medium">
                      {h}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={time.minute} onValueChange={(minute) => commitTime({ minute })}>
                <SelectTrigger className="h-9 rounded-[6px] border-[#d5dbd4] text-[14px] font-semibold shadow-none">
                  <SelectValue placeholder="Min" />
                </SelectTrigger>
                <SelectContent className="rounded-[6px]">
                  {MINUTES.map((m) => (
                    <SelectItem key={m} value={m} className="font-medium">
                      {m}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select
                value={time.period}
                onValueChange={(period) => commitTime({ period: period as "AM" | "PM" })}
              >
                <SelectTrigger className="h-9 rounded-[6px] border-[#d5dbd4] text-[14px] font-semibold shadow-none">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="rounded-[6px]">
                  <SelectItem value="AM" className="font-medium">
                    AM
                  </SelectItem>
                  <SelectItem value="PM" className="font-medium">
                    PM
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="mt-auto flex gap-2 pt-1">
              <Button
                type="button"
                variant="ghost"
                className="h-8 flex-1 rounded-[6px] px-2 text-[13px] font-bold text-[#0f5a22]"
                onClick={() => {
                  onChange("");
                  setOpen(false);
                }}
              >
                Clear
              </Button>
              <Button
                type="button"
                className="h-8 flex-1 rounded-[6px] bg-[#0f5a22] px-2 text-[13px] font-bold text-white hover:bg-[#0b4a1b]"
                onClick={() => setOpen(false)}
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
