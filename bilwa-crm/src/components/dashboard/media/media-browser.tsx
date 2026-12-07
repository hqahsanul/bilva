"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Check, Copy, ImageOff, Loader2, Search, Trash2, Upload } from "lucide-react";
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
  deleteMedia,
  listMedia,
  MEDIA_ACCEPT,
  patchMedia,
  uploadMedia,
  type MediaItem,
} from "@/lib/crm-api";
import { cn } from "@/lib/utils";

const LANDING_URL = (process.env["NEXT_PUBLIC_LANDING_URL"] ?? "http://localhost:8000").replace(
  /\/$/,
  "",
);

/** Landing-page asset paths (`/images/bilva/...`) are served by the landing site, not the CRM. */
export function mediaPreviewSrc(src: string) {
  if (src.startsWith("/images/bilva/")) return `${LANDING_URL}${src}`;
  return src;
}

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const ALL_FOLDERS = "all";
const FOLDER_PATTERN = /^[a-z0-9][a-z0-9-]{0,39}$/;

export function MediaBrowser({
  mode,
  defaultFolder,
  selectedUrl,
  onPick,
}: {
  mode: "pick" | "manage";
  /** Folder for new uploads and the initial filter. */
  defaultFolder?: string;
  selectedUrl?: string;
  onPick?: (item: MediaItem) => void;
}) {
  const [folder, setFolder] = useState(defaultFolder ?? ALL_FOLDERS);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<MediaItem[]>([]);
  const [folders, setFolders] = useState<string[]>([]);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(0);
  const [uploadFolder, setUploadFolder] = useState(defaultFolder ?? "general");
  const [editing, setEditing] = useState<MediaItem | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedQuery(query.trim()), 300);
    return () => window.clearTimeout(t);
  }, [query]);

  useEffect(() => setPage(1), [folder, debouncedQuery]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listMedia({
        folder: folder === ALL_FOLDERS ? undefined : folder,
        q: debouncedQuery || undefined,
        page,
        perPage: mode === "pick" ? 24 : 40,
      });
      setItems(res.items);
      setFolders(res.folders);
      setPages(res.pages);
      setTotal(res.total);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load images");
    } finally {
      setLoading(false);
    }
  }, [folder, debouncedQuery, page, mode]);

  useEffect(() => {
    void load();
  }, [load]);

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    const target = uploadFolder.trim().toLowerCase() || "general";
    if (!FOLDER_PATTERN.test(target)) {
      toast.error("Folder may contain lowercase letters, numbers and dashes");
      return;
    }
    const list = Array.from(files);
    setUploading((n) => n + list.length);
    let last: MediaItem | null = null;
    for (const file of list) {
      try {
        last = await uploadMedia(file, { folder: target });
      } catch (err) {
        toast.error(`${file.name}: ${err instanceof Error ? err.message : "upload failed"}`);
      } finally {
        setUploading((n) => n - 1);
      }
    }
    if (fileInput.current) fileInput.current.value = "";
    if (last) {
      toast.success(list.length === 1 ? "Image uploaded" : "Images uploaded");
      if (folder !== ALL_FOLDERS && folder !== target) setFolder(target);
      await load();
      if (mode === "pick" && list.length === 1) onPick?.(last);
    }
  }

  async function onDelete(item: MediaItem) {
    if (!window.confirm(`Delete "${item.name}"? Pages still using this image will show it as missing.`)) {
      return;
    }
    try {
      await deleteMedia(item.id);
      toast.success("Image deleted");
      if (editing?.id === item.id) setEditing(null);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    }
  }

  const folderOptions = [...new Set([...folders, ...(defaultFolder ? [defaultFolder] : [])])].sort();

  return (
    <div className="flex min-h-0 flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6b756f]" />
          <Input
            className="h-10 pl-9 text-[14px] font-semibold"
            placeholder="Search by name or alt text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <Select value={folder} onValueChange={setFolder}>
          <SelectTrigger className="h-10 w-[180px] bg-white text-[14px] font-semibold">
            <SelectValue placeholder="Folder" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_FOLDERS} className="text-[14px]">
              All folders
            </SelectItem>
            {folderOptions.map((f) => (
              <SelectItem key={f} value={f} className="text-[14px]">
                {f}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="flex items-end gap-2">
          <div>
            <label className="mb-1 block text-[12px] font-bold text-[#3d4642]">Upload to folder</label>
            <Input
              className="h-10 w-[140px] text-[14px] font-semibold"
              value={uploadFolder}
              onChange={(e) => setUploadFolder(e.target.value)}
            />
          </div>
          <input
            ref={fileInput}
            type="file"
            accept={MEDIA_ACCEPT}
            multiple={mode === "manage"}
            className="hidden"
            onChange={(e) => void onFiles(e.target.files)}
          />
          <Button
            type="button"
            className="h-10 gap-2 bg-[#0f5a22] px-4 text-[14px] font-bold text-white hover:bg-[#0b4a1b]"
            disabled={uploading > 0}
            onClick={() => fileInput.current?.click()}
          >
            {uploading > 0 ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Upload className="h-4 w-4" strokeWidth={2.5} />
            )}
            {uploading > 0 ? `Uploading ${uploading}…` : "Upload"}
          </Button>
        </div>
      </div>
      <p className="-mt-2 text-[12px] font-medium text-[#6b756f]">
        JPEG, PNG, WebP, GIF or AVIF · up to 10 MB · {total} image{total === 1 ? "" : "s"}
      </p>

      {loading && items.length === 0 ? (
        <p className="py-10 text-center text-[15px] font-semibold text-[#3d4642]">Loading…</p>
      ) : items.length === 0 ? (
        <div className="rounded-[10px] border border-dashed border-[#cfd6cb] bg-[#fafbf8] px-6 py-12 text-center">
          <p className="text-[16px] font-extrabold text-[#1b2320]">No images here yet</p>
          <p className="mt-1 text-[14px] font-medium text-[#3d4642]">Upload one to get started.</p>
        </div>
      ) : (
        <div
          className={cn(
            "grid gap-3",
            mode === "pick"
              ? "grid-cols-2 sm:grid-cols-3 md:grid-cols-4"
              : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5",
          )}
        >
          {items.map((item) => {
            const selected = !!selectedUrl && selectedUrl === item.url;
            return (
              <figure
                key={item.id}
                className={cn(
                  "group flex flex-col overflow-hidden rounded-[10px] border bg-white",
                  selected ? "border-[#0f5a22] ring-2 ring-[#0f5a22]/30" : "border-[#dce3d8]",
                )}
              >
                <button
                  type="button"
                  className="relative aspect-[4/3] overflow-hidden bg-[#eef1ec]"
                  onClick={() => (mode === "pick" ? onPick?.(item) : setEditing(item))}
                  title={mode === "pick" ? "Use this image" : "Edit details"}
                >
                  <img
                    src={mediaPreviewSrc(item.url)}
                    alt={item.alt}
                    className="h-full w-full object-cover transition-transform group-hover:scale-[1.03]"
                    loading="lazy"
                  />
                  {selected ? (
                    <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-[#0f5a22] text-white">
                      <Check className="h-3.5 w-3.5" strokeWidth={3} />
                    </span>
                  ) : null}
                </button>
                <figcaption className="flex items-center gap-1.5 px-2.5 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-bold text-[#1b2320]" title={item.name}>
                      {item.name}
                    </p>
                    <p className="text-[11px] font-semibold text-[#6b756f]">
                      {item.folder} · {formatBytes(item.size)}
                    </p>
                  </div>
                  {mode === "manage" ? (
                    <>
                      <Button
                        type="button"
                        variant="outline"
                        className="h-7 w-7 p-0"
                        title="Copy URL"
                        onClick={() => {
                          void navigator.clipboard.writeText(item.url);
                          toast.success("URL copied");
                        }}
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        className="h-7 w-7 p-0 text-[#8a3b2a]"
                        title="Delete"
                        onClick={() => void onDelete(item)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </>
                  ) : null}
                </figcaption>
              </figure>
            );
          })}
        </div>
      )}

      {pages > 1 ? (
        <div className="flex items-center justify-center gap-2">
          <Button
            type="button"
            variant="outline"
            className="h-9 px-3 text-[13px] font-bold"
            disabled={page <= 1 || loading}
            onClick={() => setPage((p) => p - 1)}
          >
            Previous
          </Button>
          <span className="text-[13px] font-semibold text-[#3d4642]">
            Page {page} of {pages}
          </span>
          <Button
            type="button"
            variant="outline"
            className="h-9 px-3 text-[13px] font-bold"
            disabled={page >= pages || loading}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </Button>
        </div>
      ) : null}

      {mode === "manage" && editing ? (
        <MediaDetailsEditor
          key={editing.id}
          item={editing}
          onClose={() => setEditing(null)}
          onSaved={async () => {
            setEditing(null);
            await load();
          }}
        />
      ) : null}
    </div>
  );
}

function MediaDetailsEditor({
  item,
  onClose,
  onSaved,
}: {
  item: MediaItem;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [name, setName] = useState(item.name);
  const [alt, setAlt] = useState(item.alt);
  const [folder, setFolder] = useState(item.folder);
  const [saving, setSaving] = useState(false);

  async function save() {
    const nextFolder = folder.trim().toLowerCase();
    if (!FOLDER_PATTERN.test(nextFolder)) {
      toast.error("Folder may contain lowercase letters, numbers and dashes");
      return;
    }
    if (!name.trim()) {
      toast.error("Name is required");
      return;
    }
    setSaving(true);
    try {
      await patchMedia(item.id, { name: name.trim(), alt: alt.trim(), folder: nextFolder });
      toast.success("Image details saved");
      await onSaved();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="grid gap-4 rounded-[12px] border border-[#dce3d8] bg-[#f7f8f5] p-4 md:grid-cols-[220px_minmax(0,1fr)]">
      <div className="aspect-[4/3] overflow-hidden rounded-lg bg-[#eef1ec]">
        {item.url ? (
          <img src={mediaPreviewSrc(item.url)} alt={item.alt} className="h-full w-full object-cover" />
        ) : (
          <ImageOff className="m-auto h-8 w-8 text-[#6b756f]" />
        )}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-[12px] font-bold text-[#3d4642]">Name</label>
          <Input className="h-10 text-[14px] font-semibold" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <label className="mb-1 block text-[12px] font-bold text-[#3d4642]">Folder</label>
          <Input className="h-10 text-[14px] font-semibold" value={folder} onChange={(e) => setFolder(e.target.value)} />
        </div>
        <div className="sm:col-span-2">
          <label className="mb-1 block text-[12px] font-bold text-[#3d4642]">Alt text</label>
          <Input
            className="h-10 text-[14px] font-semibold"
            placeholder="Describe the image for screen readers"
            value={alt}
            onChange={(e) => setAlt(e.target.value)}
          />
        </div>
        <p className="truncate text-[12px] font-medium text-[#6b756f] sm:col-span-2" title={item.url}>
          {item.url}
        </p>
        <div className="flex gap-2 sm:col-span-2">
          <Button
            type="button"
            className="h-10 bg-[#0f5a22] px-4 text-[14px] font-bold text-white hover:bg-[#0b4a1b]"
            disabled={saving}
            onClick={() => void save()}
          >
            {saving ? "Saving…" : "Save details"}
          </Button>
          <Button type="button" variant="outline" className="h-10 px-4 text-[14px] font-bold" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </section>
  );
}
