import Link from "next/link";
import { ArrowRight, Award, MessageSquare, Package, ShoppingCart, Zap } from "lucide-react";
import { Card } from "@/components/ui/card";
import { QUICK_ACTIONS } from "@/components/dashboard/dashboard-data";

const ICONS = {
  box: Package,
  cart: ShoppingCart,
  award: Award,
  message: MessageSquare,
} as const;

export function QuickActions() {
  return (
    <Card className="mt-4 flex h-auto flex-col items-stretch rounded-[10px] border-[#e3e7e0] px-[18px] py-3 shadow-[0_1px_4px_rgba(30,50,30,0.06)] sm:h-16 sm:flex-row sm:items-center sm:py-0">
      <div className="mb-3 flex items-center gap-4 border-[#e3e7e0] pr-0 text-[19px] font-extrabold text-[#0f5a22] sm:mb-0 sm:border-r sm:pr-6 sm:mr-1.5">
        <Zap className="h-6 w-6" strokeWidth={1.7} />
        <span className="text-[#1b2320]">Quick actions</span>
      </div>
      <div className="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-2 lg:flex lg:items-center lg:gap-0">
        {QUICK_ACTIONS.map((action, index) => {
          const Icon = ICONS[action.icon];
          return (
            <Link
              key={action.label}
              href={action.href}
              className={`flex h-[34px] flex-1 items-center justify-start gap-2.5 text-[14px] font-bold text-[#0f5a22] sm:justify-center lg:border-r lg:border-[#e3e7e0] ${
                index === QUICK_ACTIONS.length - 1 ? "lg:border-r-0" : ""
              }`}
            >
              <Icon className="h-[22px] w-[22px]" strokeWidth={1.7} />
              {action.label}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          );
        })}
      </div>
    </Card>
  );
}
