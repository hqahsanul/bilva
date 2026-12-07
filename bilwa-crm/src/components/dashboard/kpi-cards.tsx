import { ArrowDown, ArrowUp } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Sparkline } from "@/components/dashboard/sparkline";
import type { KpiCard } from "@/lib/crm-api";
import { cn } from "@/lib/utils";

const TONE_COLOR = {
  positive: "#2f9e44",
  amber: "#e8890c",
  negative: "#d6282b",
} as const;

const DEFAULT_SPARK = [12, 14, 10, 16, 12, 18, 14, 16, 12];

export function KpiCards({ items = [] }: { items?: KpiCard[] }) {
  if (items.length === 0) {
    return (
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card
            key={i}
            className="h-[116px] animate-pulse rounded-[10px] border-[#e3e7e0] bg-[#f6f7f4]"
          />
        ))}
      </div>
    );
  }

  return (
    <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {items.map((kpi) => {
        const color = TONE_COLOR[kpi.tone] ?? TONE_COLOR.positive;
        const TrendIcon = kpi.trend === "up" ? ArrowUp : ArrowDown;
        return (
          <Card
            key={kpi.label}
            className="relative h-[116px] rounded-[10px] border-[#e3e7e0] px-4 py-3 shadow-[0_1px_4px_rgba(30,50,30,0.06)]"
          >
            <small className="text-[14px] font-semibold text-[#2b332f]">{kpi.label}</small>
            <b className="mt-1 block text-[34px] font-extrabold leading-[1.1] tracking-[-0.02em]">
              {kpi.value}
            </b>
            <div className="flex items-center gap-1 text-[13px] text-[#2b332f]">
              <span
                className={cn(
                  "inline-flex items-center gap-0.5 font-bold",
                  kpi.tone === "positive" && "text-[#2f9e44]",
                  kpi.tone === "amber" && "text-[#e8890c]",
                  kpi.tone === "negative" && "text-[#d6282b]",
                )}
              >
                <TrendIcon className="h-3 w-3" strokeWidth={2.4} />
                {kpi.delta}
              </span>
              <span>{kpi.deltaLabel}</span>
            </div>
            <Sparkline points={kpi.spark?.length ? kpi.spark : DEFAULT_SPARK} color={color} />
          </Card>
        );
      })}
    </div>
  );
}
