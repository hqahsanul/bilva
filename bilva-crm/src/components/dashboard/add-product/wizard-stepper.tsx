"use client";

import { Check } from "lucide-react";
import { WIZARD_STEPS } from "@/components/dashboard/add-product/types";
import { cn } from "@/lib/utils";

export function WizardStepper({
  step,
  maxReached = 1,
  onStepClick,
}: {
  step: number;
  maxReached?: number;
  onStepClick?: (n: number) => void;
}) {
  return (
    <div className="mb-7 mt-6 flex max-w-[1100px] items-center overflow-x-auto">
      {WIZARD_STEPS.map((s, i) => {
        const done = s.n < step;
        const active = s.n === step;
        const clickable = s.n <= maxReached && !!onStepClick;
        return (
          <div key={s.n} className="flex min-w-0 flex-1 items-center last:flex-none">
            <button
              type="button"
              disabled={!clickable}
              onClick={() => clickable && onStepClick?.(s.n)}
              className={cn(
                "flex items-center gap-3 whitespace-nowrap text-[15px] sm:text-[17px]",
                active && "font-bold text-[#0f5a22]",
                done && "text-[#1b2320]",
                !active && !done && "text-[#3d4642]",
                clickable && "cursor-pointer",
                !clickable && "cursor-default",
              )}
            >
              <span
                className={cn(
                  "grid h-10 w-10 shrink-0 place-items-center rounded-full text-[16px]",
                  done && "bg-[#2e8b3d] text-white",
                  active && "bg-[#0f5a22] text-white shadow-[0_0_0_3px_#d7eed2]",
                  !done && !active && "border border-[#a9b2ad] bg-white text-[#3d4642]",
                )}
              >
                {done ? <Check className="h-5 w-5" strokeWidth={2.6} /> : s.n}
              </span>
              <span className={cn("hidden sm:inline", active && "inline")}>{s.label}</span>
            </button>
            {i < WIZARD_STEPS.length - 1 ? (
              <div
                className={cn(
                  "mx-3 h-[1.5px] min-w-4 flex-1",
                  s.n < step ? "bg-[#2e8b3d]" : "bg-[#c3cac6]",
                )}
              />
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
