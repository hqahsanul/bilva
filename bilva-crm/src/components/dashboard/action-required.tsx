import Link from "next/link";
import { ArrowRight, TriangleAlert } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { DashboardOverview } from "@/lib/crm-api";
import { cn } from "@/lib/utils";

export function ActionRequired({
  items = [],
}: {
  items?: DashboardOverview["actionItems"];
}) {
  return (
    <Card className="rounded-[10px] border-[#e3e7e0] shadow-[0_1px_4px_rgba(30,50,30,0.06)]">
      <CardHeader className="flex flex-row items-center justify-start gap-3.5 space-y-0 px-[18px] pb-2 pt-3.5 text-[#d6282b]">
        <TriangleAlert className="h-[22px] w-[22px]" strokeWidth={1.7} />
        <CardTitle className="text-[19px] font-extrabold text-[#0b3d17]">Requires action</CardTitle>
      </CardHeader>
      <CardContent className="px-[18px] pb-3 pt-2">
        {items.length === 0 ? (
          <p className="py-4 text-[14px] text-[#3d4642]">Nothing needs attention right now.</p>
        ) : (
          items.map((item, index) => (
            <div
              key={`${item.title}-${index}`}
              className={cn(
                "flex items-start gap-[11px] border-t border-[#e3e7e0] py-2.5",
                index === 0 && "border-t-0",
              )}
            >
              <span
                className={cn(
                  "mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full",
                  item.tone === "positive" ? "bg-[#2f9e44]" : "bg-[#e8890c]",
                )}
              />
              <div className="min-w-0 flex-1">
                <b className="block text-[15px] font-bold text-[#1b2320]">{item.title}</b>
                <small className="text-[12.5px] text-[#3d4642]">{item.detail}</small>
              </div>
              <Link
                href={item.href || "/orders"}
                className="mt-2 inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-[13px] font-bold text-[#0f5a22]"
              >
                {item.cta}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
