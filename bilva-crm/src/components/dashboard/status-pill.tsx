import { cn } from "@/lib/utils";

type Status = "Packed" | "Pending" | "Shipped" | "Low stock" | "OK";

const STYLES: Record<Status, string> = {
  Packed: "bg-[#dff0d4] text-[#22863a] before:bg-[#2f9e44]",
  Shipped: "bg-[#dff0d4] text-[#22863a] before:bg-[#2f9e44]",
  OK: "bg-[#dff0d4] text-[#22863a] before:bg-[#2f9e44]",
  Pending: "bg-[#fde8d0] text-[#d9770a] before:bg-[#e8890c]",
  "Low stock": "bg-[#fdecd6] text-[#d9770a] before:bg-[#e8890c]",
};

const FALLBACK = "bg-[#eef0ec] text-[#3d4642] before:bg-[#8a918b]";

export function StatusPill({ status }: { status: string }) {
  const style = STYLES[status as Status] ?? FALLBACK;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-[5px] px-2.5 py-0.5 text-[13px] font-semibold before:h-1.5 before:w-1.5 before:rounded-full before:content-['']",
        style,
      )}
    >
      {status}
    </span>
  );
}
