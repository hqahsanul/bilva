import Link from "next/link";
import { ArrowRight, Users } from "lucide-react";
import { Card } from "@/components/ui/card";

export function CustomersSummary({
  total = 0,
  newToday = 0,
}: {
  total?: number;
  newToday?: number;
}) {
  return (
    <Card className="mt-4 flex h-auto flex-col items-start gap-4 rounded-[10px] border-[#e3e7e0] px-[18px] py-4 text-[#0f5a22] shadow-[0_1px_4px_rgba(30,50,30,0.06)] sm:h-[78px] sm:flex-row sm:items-center sm:gap-0 sm:py-0">
      <Users className="h-[38px] w-[38px] shrink-0" strokeWidth={1.7} />
      <div className="flex h-auto items-center border-[#e3e7e0] pl-0 text-[20px] font-extrabold text-[#1b2320] sm:ml-[18px] sm:h-[34px] sm:flex-[1.3] sm:border-l sm:pl-[18px]">
        Registered customers
      </div>
      <div className="flex h-auto flex-1 gap-8 border-[#e3e7e0] pl-0 text-[#1b2320] sm:h-[42px] sm:flex-[0.8] sm:border-l sm:pl-10">
        <div>
          <b className="block text-[27px] font-extrabold leading-[1.1]">
            {total.toLocaleString("en-IN")}
          </b>
          <span className="text-[15px] text-[#2b332f]">Total</span>
        </div>
        <div>
          <b className="block text-[27px] font-extrabold leading-[1.1]">
            {newToday > 0 ? `+${newToday}` : newToday}
          </b>
          <span className="text-[15px] text-[#2b332f]">New today</span>
        </div>
      </div>
      <Link
        href="/customers"
        className="inline-flex items-center gap-2 text-[14px] font-bold text-[#0f5a22] sm:ml-auto"
      >
        View customers
        <ArrowRight className="h-4 w-4" />
      </Link>
    </Card>
  );
}
