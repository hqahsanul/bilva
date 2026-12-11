import { cn } from "@/lib/utils";
import type { OrderTone } from "@/components/dashboard/orders-data";

const TONE_STYLES: Record<OrderTone, string> = {
  ok: "bg-[#e3f1d9] before:bg-[#1f9d34]",
  warn: "bg-[#fdecd6] before:bg-[#f08c0a]",
  bad: "bg-[#fbe0e0] before:bg-[#e3342f]",
};

export function OrderStatusPill({
  label,
  tone,
}: {
  label: string;
  tone: OrderTone;
}) {
  return (
    <span
      className={cn(
        "inline-flex min-w-[72px] items-center gap-2 rounded-[7px] px-3 py-1 text-[14.5px] font-semibold text-[#1b2320] before:h-2 before:w-2 before:shrink-0 before:rounded-full before:content-['']",
        TONE_STYLES[tone],
      )}
    >
      {label}
    </span>
  );
}
