"use client";
import { uploadMedia } from "@/lib/crm-api";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { CrmListPage } from "@/components/dashboard/crm-list-page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import {
  createCertificate,
  listCertificates,
  patchCertificate,
  type CrmCertificate,
} from "@/lib/crm-api";

export function CertificatesPage() {
  const [items, setItems] = useState<CrmCertificate[]>([]);
  const [loading, setLoading] = useState(true);
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [sku, setSku] = useState("");
  const [creating, setCreating] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const res = await listCertificates();
      setItems(res.items);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load certificates");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function onStatus(id: string, status: string) {
    try {
      await patchCertificate(id, { status });
      toast.success(`Marked ${status}`);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    }
  }

  async function onCreate() {
    if (!title.trim()) {
      toast.error("Title is required");
      return;
    }
    setCreating(true);
    try {
      if (!file || !sku.trim()) throw new Error("Choose a certificate file and product SKU");
      const saved = await uploadMedia(file, { folder: "certificates" });
      await createCertificate({
        fileUrl: saved.url,
        title: title.trim(),
        sku: sku.trim() || undefined,
        status: "Pending",
      });
      setFile(null);
      setTitle("");
      setSku("");
      toast.success("Certificate created");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Create failed");
    } finally {
      setCreating(false);
    }
  }

  return (
    <CrmListPage
      title="Certificates"
      subtitle="Authenticity and lab documentation"
      actions={
        <div className="flex flex-wrap gap-2">
          <input
            key={file ? "chosen" : "empty"}
            aria-label="Certificate file"
            type="file"
            accept="application/pdf,image/jpeg,image/png"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
          <Input
            className="h-10 w-52 rounded-[6px] text-[14px] font-semibold"
            placeholder="Certificate title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void onCreate();
            }}
          />
          <Input
            className="h-10 w-36 rounded-[6px] text-[14px] font-semibold"
            placeholder="SKU (optional)"
            value={sku}
            onChange={(e) => setSku(e.target.value)}
          />
          <Button
            type="button"
            className="h-10 gap-1.5 rounded-[6px] bg-[#0f5a22] px-4 text-[14px] font-bold text-white hover:bg-[#0b4a1b]"
            disabled={creating}
            onClick={() => void onCreate()}
          >
            <Plus className="h-4 w-4" strokeWidth={2.5} />
            {creating ? "Adding…" : "Add"}
          </Button>
        </div>
      }
    >
      {loading ? (
        <p className="py-10 text-center text-[15px] font-semibold text-[#3d4642]">Loading…</p>
      ) : items.length === 0 ? (
        <p className="py-10 text-center text-[15px] font-semibold text-[#3d4642]">
          No certificates yet. Add one above.
        </p>
      ) : (
        <Table className="text-[15px]">
          <TableHeader>
            <TableRow>
              {["Title", "SKU", "Status", "Notes", "Actions"].map((h) => (
                <TableHead
                  key={h}
                  className="bg-[#f1f2ef] text-[14px] font-extrabold text-[#1b2320]"
                >
                  {h}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((c) => (
              <TableRow key={c.id}>
                <TableCell className="font-semibold text-[#1b2320]">
                  {c.fileUrl && /^https?:\/\//.test(c.fileUrl) ? (
                    <a className="underline" href={c.fileUrl} target="_blank" rel="noreferrer">
                      {c.title}
                    </a>
                  ) : (
                    c.title
                  )}
                </TableCell>
                <TableCell className="font-medium text-[#2b332f]">{c.sku || "—"}</TableCell>
                <TableCell className="font-semibold">{c.status}</TableCell>
                <TableCell className="max-w-[220px] truncate font-medium text-[#3d4642]">
                  {c.notes || "—"}
                </TableCell>
                <TableCell>
                  <div className="flex gap-2">
                    <Select value={c.status} onValueChange={(value) => void onStatus(c.id, value)}>
                      <SelectTrigger className="h-9 w-[130px] rounded-[6px] text-[13px] font-semibold">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Pending">Pending</SelectItem>
                        <SelectItem value="Approved">Approved</SelectItem>
                        <SelectItem value="Rejected">Rejected</SelectItem>
                      </SelectContent>
                    </Select>
                    <Button
                      type="button"
                      variant="outline"
                      className="h-9 rounded-[6px] text-[13px] font-bold"
                      onClick={() => void load()}
                    >
                      Refresh
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </CrmListPage>
  );
}
