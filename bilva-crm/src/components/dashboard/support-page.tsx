"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { CrmListPage } from "@/components/dashboard/crm-list-page";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { listSupport, patchSupport, type CrmSupportTicket } from "@/lib/crm-api";

const STATUSES = ["Open", "In progress", "Resolved"] as const;

export function SupportPage() {
  const [items, setItems] = useState<CrmSupportTicket[]>([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const res = await listSupport();
      setItems(res.items);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load support requests");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function onStatus(id: string, status: string) {
    try {
      await patchSupport(id, status);
      toast.success("Request updated");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    }
  }

  return (
    <CrmListPage title="Support" subtitle="Questions raised from a customer account">
      {loading ? (
        <p className="py-8 text-center text-sm text-[#3d4642]">Loading…</p>
      ) : items.length === 0 ? (
        <p className="py-8 text-center text-sm text-[#3d4642]">No support requests yet.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              {["Customer", "Topic", "Message", "Status", "Opened"].map((h) => (
                <TableHead key={h} className="bg-[#f1f2ef] font-extrabold text-[#1b2320]">
                  {h}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((ticket) => (
              <TableRow key={ticket.id}>
                <TableCell>
                  {ticket.name}
                  <p>{ticket.email}</p>
                  <p>{ticket.phone}</p>
                </TableCell>
                <TableCell>
                  {ticket.issueType}
                  {ticket.orderId ? <p>{ticket.orderId}</p> : null}
                </TableCell>
                <TableCell className="max-w-sm whitespace-pre-wrap">{ticket.message}</TableCell>
                <TableCell>
                  <Select value={ticket.status} onValueChange={(value) => void onStatus(ticket.id, value)}>
                    <SelectTrigger className="h-8 w-[150px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {STATUSES.map((status) => (
                        <SelectItem key={status} value={status}>
                          {status}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </TableCell>
                <TableCell>{ticket.createdAt}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </CrmListPage>
  );
}
