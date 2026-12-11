"use client";

import { useState } from "react";
import { ImageIcon, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { MediaBrowser, mediaPreviewSrc } from "@/components/dashboard/media/media-browser";
import type { MediaItem } from "@/lib/crm-api";
import { cn } from "@/lib/utils";

export function MediaPickerDialog({
  open,
  onOpenChange,
  folder,
  selectedUrl,
  onPick,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  folder?: string;
  selectedUrl?: string;
  onPick: (item: MediaItem) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[88vh] w-[min(960px,94vw)] max-w-none flex-col gap-4 overflow-hidden bg-white">
        <DialogHeader>
          <DialogTitle className="text-[20px] font-extrabold text-[#1b2320]">Choose an image</DialogTitle>
          <DialogDescription className="text-[14px] font-medium text-[#3d4642]">
            Pick from the media library or upload a new image.
          </DialogDescription>
        </DialogHeader>
        <div className="bilva-thin-scroll min-h-0 flex-1 overflow-y-auto pr-1">
          {open ? (
            <MediaBrowser
              mode="pick"
              defaultFolder={folder}
              selectedUrl={selectedUrl}
              onPick={(item) => {
                onPick(item);
                onOpenChange(false);
              }}
            />
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Image URL field with a thumbnail and a media-library picker. Picking can also fill the alt text. */
export function ImageField({
  value,
  onChange,
  onAltSuggested,
  folder,
  className,
}: {
  value: string;
  onChange: (url: string) => void;
  onAltSuggested?: (alt: string) => void;
  folder?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [broken, setBroken] = useState<string | null>(null);

  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-14 w-20 shrink-0 items-center justify-center overflow-hidden rounded-md border border-[#d5dbd4] bg-[#eef1ec]"
        title="Choose from media library"
      >
        {value && broken !== value ? (
          <img
            src={mediaPreviewSrc(value)}
            alt=""
            className="h-full w-full object-cover"
            onError={() => setBroken(value)}
          />
        ) : (
          <ImageIcon className="h-5 w-5 text-[#6b756f]" />
        )}
      </button>
      <Input
        className="h-10 min-w-0 flex-1 rounded-md border-[#d5dbd4] bg-white text-[13px] font-semibold text-[#1b2320] shadow-none"
        placeholder="Image URL"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {value ? (
        <Button
          type="button"
          variant="outline"
          className="h-10 w-10 shrink-0 p-0"
          title="Clear image"
          onClick={() => onChange("")}
        >
          <X className="h-4 w-4" />
        </Button>
      ) : null}
      <Button
        type="button"
        variant="outline"
        className="h-10 shrink-0 px-3 text-[13px] font-bold"
        onClick={() => setOpen(true)}
      >
        Choose
      </Button>
      <MediaPickerDialog
        open={open}
        onOpenChange={setOpen}
        folder={folder}
        selectedUrl={value}
        onPick={(item) => {
          onChange(item.url);
          if (item.alt) onAltSuggested?.(item.alt);
        }}
      />
    </div>
  );
}
