"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { CrmListPage } from "@/components/dashboard/crm-list-page";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { listInvoices, type CrmInvoice } from "@/lib/crm-api";

export function InvoicesPage() {
  const [items, setItems] = useState<CrmInvoice[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void listInvoices()
      .then((res) => setItems(res.items))
      .catch((err) => toast.error(err instanceof Error ? err.message : "Failed to load invoices"))
      .finally(() => setLoading(false));
  }, []);

  return (
    <CrmListPage
      title="Invoices"
      subtitle="Issued when a payment is confirmed. Prices are treated as GST-inclusive at 3%."
    >
      {loading ? (
        <p className="py-8 text-center text-sm text-[#3d4642]">Loading…</p>
      ) : items.length === 0 ? (
        <p className="py-8 text-center text-sm text-[#3d4642]">
          No invoices yet. One is created when an order is marked paid.
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              {["Invoice", "Order", "Customer", "Taxable", "GST", "Total", "Status", "Issued"].map((h) => (
                <TableHead key={h} className="bg-[#f1f2ef] font-extrabold text-[#1b2320]">
                  {h}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((invoice) => (
              <TableRow key={invoice.id}>
                <TableCell className="font-semibold">{invoice.invoiceNumber}</TableCell>
                <TableCell>
                  <Link className="underline" href={`/orders/${invoice.orderId}`}>
                    {invoice.orderId}
                  </Link>
                </TableCell>
                <TableCell>{invoice.customerName}</TableCell>
                <TableCell>{invoice.taxableValue}</TableCell>
                <TableCell>
                  {invoice.gstAmount}
                  <p className="text-[12px] text-[#5c6b62]">
                    CGST {invoice.cgst} · SGST {invoice.sgst}
                  </p>
                </TableCell>
                <TableCell>{invoice.total}</TableCell>
                <TableCell>{invoice.status}</TableCell>
                <TableCell>{invoice.issuedAt}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </CrmListPage>
  );
}
