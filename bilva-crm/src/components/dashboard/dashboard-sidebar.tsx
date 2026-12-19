"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Award,
  BarChart3,
  Building2,
  CheckCheck,
  ChevronsLeft,
  ChevronsRight,
  ClipboardList,
  Coins,
  Factory,
  FileText,
  Filter,
  Gift,
  Headset,
  Home,
  Images,
  Layers,
  Megaphone,
  Package,
  Settings,
  ShoppingCart,
  Sparkles,
  Tag,
  Ticket,
  Truck,
  Users,
} from "lucide-react";
import { BilvaLogo } from "@/components/bilva-logo";
import { NAV_ITEMS } from "@/components/dashboard/dashboard-data";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

const ICONS = {
  home: Home,
  cart: ShoppingCart,
  box: Package,
  layers: Layers,
  tag: Tag,
  filter: Filter,
  image: Images,
  cert: Award,
  bars: BarChart3,
  users: Users,
  building: Building2,
  ticket: Ticket,
  file: FileText,
  headset: Headset,
  coins: Coins,
  gift: Gift,
  megaphone: Megaphone,
  clipboard: ClipboardList,
  factory: Factory,
  check: CheckCheck,
  spark: Sparkles,
  truck: Truck,
  settings: Settings,
} as const;

type DashboardSidebarProps = {
  className?: string;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  showCollapseToggle?: boolean;
};

export function DashboardSidebar({
  className,
  collapsed = false,
  onToggleCollapse,
  showCollapseToggle = true,
}: DashboardSidebarProps) {
  const pathname = usePathname();
  const exactMatch = NAV_ITEMS.find((nav) => nav.href === pathname);
  const prefixMatch = [...NAV_ITEMS]
    .filter((nav) => pathname.startsWith(nav.href))
    .sort((a, b) => b.href.length - a.href.length)[0];
  const activeItem = exactMatch ?? prefixMatch;

  return (
    <TooltipProvider delayDuration={200}>
      <aside
        className={cn(
          "bilva-thin-scroll sticky top-0 flex h-screen flex-col overflow-auto border-r border-[#e3e7e0] bg-white py-3.5 transition-[width,padding] duration-200",
          collapsed ? "w-[72px] px-1.5" : "w-[268px] px-2",
          className,
        )}
      >
        <div
          className={cn(
            "flex items-center",
            collapsed ? "justify-center px-1" : "px-2.5",
          )}
        >
          <BilvaLogo size={collapsed ? 40 : 64} />
        </div>

        {!collapsed ? (
          <div className="mt-0.5 mb-1.5 border-b border-[#e3e7e0] px-3 pb-3.5 pt-3 text-[11px] font-semibold leading-[1.5] text-[#222]">
            BILVA ECOMMERCE ADMIN
            <br />
            BLW-S089
          </div>
        ) : (
          <div className="mx-auto my-3 h-px w-8 bg-[#e3e7e0]" />
        )}

        <nav className="flex flex-1 flex-col">
          {NAV_ITEMS.map((item) => {
            const Icon = ICONS[item.icon];
            const active = activeItem?.label === item.label;
            const link = (
              <Link
                key={item.label}
                href={item.href}
                title={collapsed ? item.label : undefined}
                className={cn(
                  "mb-0 flex h-[42px] items-center rounded-md text-[14px] font-semibold text-[#1c2420] transition-colors",
                  collapsed ? "justify-center px-0" : "gap-3.5 px-3.5",
                  "small" in item && item.small && !collapsed && "text-[13px]",
                  active
                    ? "mb-1 bg-[#0f5a22] font-bold text-white hover:bg-[#0f5a22] hover:text-white"
                    : "hover:bg-[#f3f6f1]",
                )}
              >
                <Icon className="h-[19px] w-[19px] shrink-0" strokeWidth={1.7} />
                {!collapsed ? item.label : null}
              </Link>
            );

            if (!collapsed) return link;

            return (
              <Tooltip key={item.label}>
                <TooltipTrigger asChild>{link}</TooltipTrigger>
                <TooltipContent side="right">{item.label}</TooltipContent>
              </Tooltip>
            );
          })}
        </nav>

        {showCollapseToggle && onToggleCollapse ? (
          <div className={cn("mt-3 border-t border-[#e3e7e0] pt-3", collapsed ? "px-0" : "px-1")}>
            <Button
              type="button"
              variant="ghost"
              onClick={onToggleCollapse}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className={cn(
                "h-10 w-full rounded-md text-[#0b3d17] hover:bg-[#f3f6f1] hover:text-[#0b3d17]",
                collapsed ? "justify-center px-0" : "justify-start gap-2 px-3",
              )}
            >
              {collapsed ? (
                <ChevronsRight className="h-4 w-4" />
              ) : (
                <>
                  <ChevronsLeft className="h-4 w-4" />
                  <span className="text-[13px] font-semibold">Hide sidebar</span>
                </>
              )}
            </Button>
          </div>
        ) : null}
      </aside>
    </TooltipProvider>
  );
}
