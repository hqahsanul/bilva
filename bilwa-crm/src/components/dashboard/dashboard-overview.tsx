"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import { ArrowRight, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { BilwaLeavesIcon } from "@/components/login/bilwa-leaves-icon";
import { ActionRequired } from "@/components/dashboard/action-required";
import { CustomersSummary } from "@/components/dashboard/customers-summary";
import {
  createDashboardPeriod,
  DashboardPeriodPicker,
  type DashboardPeriod,
} from "@/components/dashboard/dashboard-period-picker";
import { FulfillmentProgress } from "@/components/dashboard/fulfillment-progress";
import { InventoryWatchlist } from "@/components/dashboard/inventory-watchlist";
import { KpiCards } from "@/components/dashboard/kpi-cards";
import { OrdersRevenueChart } from "@/components/dashboard/orders-revenue-chart";
import { QuickActions } from "@/components/dashboard/quick-actions";
import { RecentOrders } from "@/components/dashboard/recent-orders";
import { Card } from "@/components/ui/card";
import { getDashboardOverview, type DashboardOverview } from "@/lib/crm-api";

export function DashboardOverview() {
  const [period, setPeriod] = useState<DashboardPeriod>(() => createDashboardPeriod("last7"));
  const [data, setData] = useState<DashboardOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const todayLabel = format(new Date(), "d MMMM yyyy");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    getDashboardOverview()
      .then((overview) => {
        if (!cancelled) setData(overview);
      })
      .catch((err) => {
        if (!cancelled) {
          toast.error(err instanceof Error ? err.message : "Failed to load dashboard");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="flex min-w-0 flex-col px-3.5 pb-0 pt-3.5 sm:px-[19px] sm:pt-3.5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div>
          <h1 className="flex flex-wrap items-center gap-3.5 text-[28px] font-extrabold leading-[1.2] tracking-[-0.02em] text-[#1b2320] sm:text-[34px]">
            Overview
            {!loading && data ? (
              <span className="rounded-[5px] bg-[#dff0d4] px-2.5 py-0.5 text-[12px] font-extrabold text-[#0b3d17]">
                LIVE
              </span>
            ) : null}
          </h1>
          <p className="mt-0.5 text-[14px] text-[#2b332f]">
            Today, {todayLabel} · Operational summary for your Bilva store.
          </p>
        </div>
        <DashboardPeriodPicker value={period} onChange={setPeriod} />
      </div>

      <Card className="mt-3.5 flex items-center gap-4 rounded-lg border-[#d9e8cc] bg-gradient-to-r from-[#eaf4e0] via-[#e3f0d9] to-[#d3e8c5] px-4 py-2.5 text-[#0f5a22] shadow-none">
        <BilwaLeavesIcon width={32} height={28} fill="currentColor" />
        <div>
          <h3 className="text-[19px] font-extrabold leading-[1.2] text-[#0b3d17]">
            Good morning, Admin!
          </h3>
          <p className="mt-0.5 text-[13.5px] text-[#27332c]">
            Here&apos;s how BILVA is performing today. Orders, revenue, and items needing attention
            are pulled from your live CRM API.
          </p>
        </div>
      </Card>

      <KpiCards items={data?.kpis} />
      <CustomersSummary
        total={data?.customers.total ?? 0}
        newToday={data?.customers.newToday ?? 0}
      />

      <div className="mt-4 grid grid-cols-1 gap-3.5 xl:grid-cols-[1.8fr_1fr]">
        <OrdersRevenueChart periodLabel={period.label} data={data?.chart} />
        <ActionRequired items={data?.actionItems} />
      </div>

      <div className="mt-4 flex h-auto flex-col items-start gap-3 rounded-lg border border-[#f4dcc2] bg-[#fcefdf] px-[18px] py-3 text-[15.5px] font-extrabold text-[#b3400b] sm:h-10 sm:flex-row sm:items-center sm:py-0">
        <TriangleAlert className="h-[22px] w-[22px] shrink-0" strokeWidth={1.7} />
        <span className="text-[#5a2a05]">Review metal rates before locking new gold orders.</span>
        <Link
          href="/metal-rates"
          className="inline-flex items-center gap-2 text-[14px] font-bold text-[#0b3d17] underline sm:ml-auto"
        >
          Check metal rate
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      <RecentOrders items={data?.recentOrders} />

      <div className="mt-4 grid grid-cols-1 gap-3.5 lg:grid-cols-[1fr_1.2fr]">
        <FulfillmentProgress items={data?.fulfillment} />
        <InventoryWatchlist items={data?.inventoryWatch} />
      </div>

      <QuickActions />

      <footer className="mt-6 flex flex-col gap-2 border-t border-[#e3e7e0] px-1 py-3.5 pb-[18px] text-[13px] text-[#3d4642] sm:flex-row sm:items-center sm:justify-between">
        <div>© 2026 Bilva · Admin workspace</div>
        <div className="flex items-center gap-[18px]">
          <Link href="/settings" className="font-medium text-inherit">
            Settings
          </Link>
          <span>·</span>
          <Link href="/privacy" className="font-medium text-inherit">
            Privacy
          </Link>
          <span>·</span>
          <span>Version 1.0</span>
        </div>
      </footer>
    </div>
  );
}
