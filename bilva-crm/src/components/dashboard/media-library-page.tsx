"use client";

import { CrmListPage } from "@/components/dashboard/crm-list-page";
import { MediaBrowser } from "@/components/dashboard/media/media-browser";

export function MediaLibraryPage() {
  return (
    <CrmListPage
      title="Media library"
      subtitle="Images used across the landing site and product pages. Click an image to edit its details."
    >
      <MediaBrowser mode="manage" />
    </CrmListPage>
  );
}
