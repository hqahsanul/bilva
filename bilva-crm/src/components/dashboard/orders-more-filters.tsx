"use client";

import {useEffect, useState} from "react";
import {listCategories} from "@/lib/crm-api";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export type OrdersMoreFiltersValue = {
  categories: string[];
  channels: string[];
};

const CHANNEL_OPTIONS = ["Website", "WhatsApp", "Store", "Corporate"] as const;

type OrdersMoreFiltersProps = {
  value: OrdersMoreFiltersValue;
  onChange: (value: OrdersMoreFiltersValue) => void;
  className?: string;
};

export function OrdersMoreFilters({ value, onChange, className }: OrdersMoreFiltersProps) {
  const [categories, setCategories] = useState<string[]>([]);
  useEffect(() => {
    void listCategories().then(({items}) => setCategories(items.map(item => item.name))).catch(() => setCategories([]));
  }, []);
  const activeCount = value.categories.length + value.channels.length;

  function toggleCategory(category: string, checked: boolean) {
    onChange({
      ...value,
      categories: checked
        ? [...value.categories, category]
        : value.categories.filter((item) => item !== category),
    });
  }

  function toggleChannel(channel: string, checked: boolean) {
    onChange({
      ...value,
      channels: checked
        ? [...value.channels, channel]
        : value.channels.filter((item) => item !== channel),
    });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className={cn(
            "h-9 gap-2 rounded-lg border-[#cfd6d0] bg-white px-3.5 text-[13.5px] font-semibold text-[#1b2320] shadow-none",
            className,
          )}
        >
          More filters{activeCount > 0 ? ` (${activeCount})` : ""}
          <ChevronDown className="h-4 w-4 opacity-70" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-56">
        <DropdownMenuLabel>Category</DropdownMenuLabel>
        {categories.map((category) => (
          <DropdownMenuCheckboxItem
            key={category}
            checked={value.categories.includes(category)}
            onCheckedChange={(checked) => toggleCategory(category, checked === true)}
            onSelect={(event) => event.preventDefault()}
          >
            {category}
          </DropdownMenuCheckboxItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuLabel>Channel</DropdownMenuLabel>
        {CHANNEL_OPTIONS.map((channel) => (
          <DropdownMenuCheckboxItem
            key={channel}
            checked={value.channels.includes(channel)}
            onCheckedChange={(checked) => toggleChannel(channel, checked === true)}
            onSelect={(event) => event.preventDefault()}
          >
            {channel}
          </DropdownMenuCheckboxItem>
        ))}
        <DropdownMenuSeparator />
        <button
          type="button"
          className="w-full px-2 py-1.5 text-left text-sm font-semibold text-[#0f5a22]"
          onClick={() => onChange({ categories: [], channels: [] })}
        >
          Clear more filters
        </button>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
