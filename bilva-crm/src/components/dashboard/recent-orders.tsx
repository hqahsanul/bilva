import Link from "next/link";
import { ArrowRight, ShoppingCart } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { StatusPill } from "@/components/dashboard/status-pill";
import type { DashboardOverview } from "@/lib/crm-api";

export function RecentOrders({
  items = [],
}: {
  items?: DashboardOverview["recentOrders"];
}) {
  return (
    <Card className="mt-4 rounded-[10px] border-[#e3e7e0] shadow-[0_1px_4px_rgba(30,50,30,0.06)]">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 px-[18px] pb-1 pt-3.5">
        <CardTitle className="flex items-center gap-3.5 text-[19px] font-extrabold text-[#1b2320]">
          <ShoppingCart className="h-[22px] w-[22px] text-[#0f5a22]" strokeWidth={1.7} />
          Recent orders
        </CardTitle>
        <Link
          href="/orders"
          className="inline-flex items-center gap-2 text-[13.5px] font-bold text-[#0f5a22]"
        >
          View all orders
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </CardHeader>
      <CardContent className="px-[18px] pb-3 pt-0">
        {items.length === 0 ? (
          <p className="py-6 text-center text-[14px] text-[#3d4642]">No recent orders yet.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="border-0 hover:bg-transparent">
                {["Order #", "Customer", "Item", "Amount", "Status", "View"].map((heading) => (
                  <TableHead
                    key={heading}
                    className="bg-[#f1f2ef] px-2 py-1.5 text-[13.5px] font-extrabold text-[#1b2320]"
                  >
                    {heading}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((order) => (
                <TableRow key={order.id} className="border-[#eceee9] hover:bg-transparent">
                  <TableCell className="h-[27px] px-2 py-1.5 text-[13.5px]">{order.id}</TableCell>
                  <TableCell className="h-[27px] px-2 py-1.5 text-[13.5px]">
                    {order.customer}
                  </TableCell>
                  <TableCell className="h-[27px] px-2 py-1.5 text-[13.5px]">{order.item}</TableCell>
                  <TableCell className="h-[27px] px-2 py-1.5 text-[13.5px]">
                    {order.amount}
                  </TableCell>
                  <TableCell className="h-[27px] px-2 py-1.5">
                    <StatusPill status={order.status} />
                  </TableCell>
                  <TableCell className="h-[27px] px-2 py-1.5">
                    <Link
                      href={`/orders/${order.id}`}
                      className="inline-flex items-center gap-2 text-[13.5px] font-bold text-[#0f5a22]"
                    >
                      View
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
