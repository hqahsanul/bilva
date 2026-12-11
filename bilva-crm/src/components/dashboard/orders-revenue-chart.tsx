"use client";

import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { DashboardOverview } from "@/lib/crm-api";

export function OrdersRevenueChart({
  periodLabel = "Last 7 days",
  data = [],
}: {
  periodLabel?: string;
  data?: DashboardOverview["chart"];
}) {
  const maxOrders = Math.max(5, ...data.map((d) => d.orders), 0);
  const maxRevenue = Math.max(1, ...data.map((d) => d.revenue), 0);

  return (
    <Card className="rounded-[10px] border-[#e3e7e0] shadow-[0_1px_4px_rgba(30,50,30,0.06)]">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 px-[18px] pb-2 pt-3.5">
        <CardTitle className="text-[19px] font-extrabold text-[#1b2320]">
          Orders & Revenue — {periodLabel}
        </CardTitle>
        <div className="hidden items-center gap-[18px] text-[12px] font-medium text-[#333] sm:flex">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-0.5 w-5 bg-[#0f5a22]" />
            Orders
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-[26px] rounded-sm bg-[#d9efcf]" />
            Revenue
          </span>
        </div>
      </CardHeader>
      <CardContent className="px-[18px] pb-4 pt-0">
        <div className="h-[250px] w-full">
          {data.length === 0 ? (
            <div className="flex h-full items-center justify-center text-[14px] text-[#3d4642]">
              No chart data yet.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={data} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e8ebe6" />
                <XAxis
                  dataKey="day"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "#222", fontSize: 12 }}
                />
                <YAxis
                  yAxisId="orders"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "#222", fontSize: 12 }}
                  domain={[0, Math.ceil(maxOrders * 1.2)]}
                />
                <YAxis
                  yAxisId="revenue"
                  orientation="right"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "#222", fontSize: 12 }}
                  domain={[0, Math.ceil(maxRevenue * 1.2 * 10) / 10]}
                  tickFormatter={(value) => Number(value).toFixed(1)}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: 8,
                    border: "1px solid #e3e7e0",
                    fontSize: 13,
                  }}
                  formatter={(value: number, name: string) =>
                    name === "revenue" ? [`₹${value.toFixed(2)}L`, "Revenue"] : [value, "Orders"]
                  }
                />
                <Bar
                  yAxisId="revenue"
                  dataKey="revenue"
                  fill="#dff0d4"
                  radius={[4, 4, 0, 0]}
                  barSize={42}
                />
                <Line
                  yAxisId="orders"
                  type="monotone"
                  dataKey="orders"
                  stroke="#0f5a22"
                  strokeWidth={1.8}
                  dot={{ r: 4, fill: "#fff", stroke: "#0f5a22", strokeWidth: 1.8 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
