"use client";
import { downloadEnquiry } from "@/lib/crm-api";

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
import { listEnquiries, patchEnquiry, type CrmEnquiry } from "@/lib/crm-api";

export function EnquiriesPage() {
  const [items, setItems] = useState<CrmEnquiry[]>([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const res = await listEnquiries();
      setItems(res.items);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load enquiries");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function onStatus(id: string, status: string) {
    try {
      await patchEnquiry(id, { status });
      toast.success("Enquiry updated");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    }
  }

  return (
    <CrmListPage title="Corporate Enquiries" subtitle="Inbound B2B and bulk purchase requests">
      {loading ? (
        <p className="py-8 text-center text-sm text-[#3d4642]">Loading…</p>
      ) : items.length === 0 ? (
        <p className="py-8 text-center text-sm text-[#3d4642]">No enquiries yet.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              {["Company", "Contact", "Email", "Status", "Created", "Update"].map((h) => (
                <TableHead key={h} className="bg-[#f1f2ef] font-extrabold text-[#1b2320]">
                  {h}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((e) => (
              <TableRow key={e.id}>
                <TableCell>{e.companyName}</TableCell>
                <TableCell>{e.contactName}</TableCell>
                <TableCell>
                  {e.email}
                  <p>{e.phone}</p>
                  <p className="max-w-sm whitespace-pre-wrap">{e.message}</p>
                  <small>{e.id}</small>
                  {e.attachmentName && (
                    <button
                      className="block underline"
                      onClick={() =>
                        void downloadEnquiry(e.id, e.attachmentName!).catch(() =>
                          toast.error("Download failed"),
                        )
                      }
                    >
                      Download {e.attachmentName}
                    </button>
                  )}
                </TableCell>
                <TableCell>{e.status}</TableCell>
                <TableCell>{e.createdAt || "—"}</TableCell>
                <TableCell>
                  <Select value={e.status} onValueChange={(v) => void onStatus(e.id, v)}>
                    <SelectTrigger className="h-8 w-[140px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="New">New</SelectItem>
                      <SelectItem value="In progress">In progress</SelectItem>
                      <SelectItem value="Closed">Closed</SelectItem>
                    </SelectContent>
                  </Select>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </CrmListPage>
  );
}
