"use client";

import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";

export function CrmListPage({
  title,
  subtitle,
  actions,
  children,
  live = true,
}: {
  title: string;
  subtitle: string;
  actions?: ReactNode;
  children: ReactNode;
  live?: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-col px-3.5 pb-8 pt-4 sm:px-[19px]">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div>
          <h1 className="flex flex-wrap items-center gap-3.5 text-[28px] font-extrabold leading-[1.2] tracking-[-0.02em] text-[#1b2320] sm:text-[34px]">
            {title}
            {live ? (
              <span className="rounded-[5px] bg-[#dff0d4] px-2.5 py-0.5 text-[12px] font-extrabold text-[#0b3d17]">
                LIVE
              </span>
            ) : null}
          </h1>
          <p className="mt-0.5 text-[15px] font-medium text-[#2b332f]">{subtitle}</p>
        </div>
        {actions ? <div className="flex flex-wrap gap-3">{actions}</div> : null}
      </div>
      <Card className="mt-5 rounded-[10px] border-[#e3e7e0] p-4 shadow-[0_1px_4px_rgba(30,50,30,0.06)] sm:p-5">
        {children}
      </Card>
    </div>
  );
}
