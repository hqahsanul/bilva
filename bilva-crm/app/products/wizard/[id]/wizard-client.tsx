"use client";

import { useParams, useSearchParams } from "next/navigation";
import { AddProductWizard } from "@/components/dashboard/add-product/add-product-wizard";

export function ProductWizardClient() {
  const params = useParams<{ id: string }>();
  const search = useSearchParams();
  const step = Number(search.get("step") || "1");

  return (
    <AddProductWizard
      productId={params.id}
      initialStep={Number.isFinite(step) ? Math.min(Math.max(step, 1), 4) : 1}
    />
  );
}
