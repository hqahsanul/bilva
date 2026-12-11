"use client";

import { useState } from "react";
import { format } from "date-fns";
import { Calendar as CalendarIcon, ChevronDown } from "lucide-react";
import type { DateRange } from "react-day-picker";
import { Calendar } from "@/components/ui/calendar";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

type DateRangePickerProps = {
  value?: DateRange;
  onChange?: (range: DateRange | undefined) => void;
  className?: string;
  placeholder?: string;
};

export function DateRangePicker({
  value,
  onChange,
  className,
  placeholder = "Date range",
}: DateRangePickerProps) {
  const [open, setOpen] = useState(false);

  const label =
    value?.from && value?.to
      ? `${format(value.from, "d MMM yyyy")} – ${format(value.to, "d MMM yyyy")}`
      : value?.from
        ? `${format(value.from, "d MMM yyyy")} – …`
        : placeholder;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className={cn(
            "h-9 justify-start gap-2 rounded-lg border-[#cfd6d0] bg-white px-3.5 text-[13.5px] font-semibold text-[#1b2320] shadow-none",
            !value?.from && "text-[#1b2320]",
            className,
          )}
        >
          <CalendarIcon className="h-[18px] w-[18px]" strokeWidth={1.7} />
          <span className="truncate">{label}</span>
          <ChevronDown className="ml-auto h-4 w-4 shrink-0 opacity-70" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-0">
        <Calendar
          mode="range"
          numberOfMonths={2}
          defaultMonth={value?.from}
          selected={value}
          onSelect={(range) => {
            onChange?.(range);
            if (range?.from && range?.to) setOpen(false);
          }}
          className="bg-white p-3"
        />
        <div className="flex items-center justify-between border-t border-[#e3e7e0] px-3 py-2">
          <Button
            type="button"
            variant="ghost"
            className="h-8 px-2 text-[13px] font-semibold text-[#0f5a22]"
            onClick={() => {
              onChange?.(undefined);
              setOpen(false);
            }}
          >
            Clear
          </Button>
          <Button
            type="button"
            className="h-8 bg-[#0f5a22] px-3 text-[13px] font-semibold text-white hover:bg-[#0b4a1b]"
            onClick={() => setOpen(false)}
          >
            Done
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
