import { Package } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { DashboardOverview } from "@/lib/crm-api";

export function FulfillmentProgress({
  items = [],
}: {
  items?: DashboardOverview["fulfillment"];
}) {
  return (
    <Card className="rounded-[10px] border-[#e3e7e0] shadow-[0_1px_4px_rgba(30,50,30,0.06)]">
      <CardHeader className="flex flex-row items-center justify-start gap-4 space-y-0 px-[18px] pb-1 pt-3.5 text-[#0f5a22]">
        <Package className="h-[22px] w-[22px]" strokeWidth={1.7} />
        <CardTitle className="text-[19px] font-extrabold text-[#1b2320]">
          Fulfillment progress
        </CardTitle>
      </CardHeader>
      <CardContent className="px-[18px] pb-4 pt-2">
        {items.length === 0 ? (
          <p className="mt-4 text-[14px] text-[#3d4642]">No fulfillment data yet.</p>
        ) : (
          items.map((item, index) => (
            <div
              key={item.label}
              className={`grid grid-cols-[62px_1fr_58px] items-center gap-2 text-[14px] ${index === 0 ? "mt-4" : "mt-3.5"}`}
            >
              <span>{item.label}</span>
              <div className="h-2 overflow-hidden rounded bg-[#dcdfdc]">
                <div
                  className="h-full rounded"
                  style={{ width: `${item.value}%`, backgroundColor: item.color }}
                />
              </div>
              <span className="text-right">{item.count}</span>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
