"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

const triggerClass =
  "h-[46px] w-full rounded-[6px] border-[#c8cfcb] bg-white px-3 text-[15px] font-semibold text-[#1b2320] shadow-none focus:ring-1 focus:ring-[#0f5a22]/30 data-[placeholder]:text-[#6b756f]";

export function WizardSelect({
  value,
  onValueChange,
  options,
  placeholder = "Select…",
  className,
  triggerClassName,
}: {
  value: string;
  onValueChange: (value: string) => void;
  options: readonly string[] | string[];
  placeholder?: string;
  className?: string;
  triggerClassName?: string;
}) {
  return (
    <Select value={value || undefined} onValueChange={onValueChange}>
      <SelectTrigger className={cn(triggerClass, triggerClassName, className)}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent className="rounded-[6px] border-[#d5dbd4]">
        {options.map((opt) => (
          <SelectItem
            key={opt}
            value={opt}
            className="cursor-pointer text-[15px] font-medium"
          >
            {opt}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
