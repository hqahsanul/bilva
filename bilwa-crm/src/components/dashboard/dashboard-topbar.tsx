"use client";

import { Bell, ChevronDown, Menu, Search, User } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type DashboardTopbarProps = {
  onOpenNav?: () => void;
  onLogout?: () => void;
};

export function DashboardTopbar({ onOpenNav, onLogout }: DashboardTopbarProps) {
  return (
    <header className="flex items-center gap-3 border-b border-[#e3e7e0] bg-white px-4 py-2.5 sm:gap-4 sm:px-5">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="lg:hidden"
        onClick={onOpenNav}
        aria-label="Open navigation"
      >
        <Menu className="h-5 w-5" />
      </Button>

      <label className="flex h-9 max-w-[760px] min-w-0 flex-1 items-center gap-3 rounded-lg border border-[#cfd6d0] bg-[#f8f8f6] px-3.5 text-[#5a6560]">
        <Search className="h-[18px] w-[18px] shrink-0" strokeWidth={1.7} />
        <Input
          className="h-auto w-auto min-w-0 flex-1 border-0 bg-transparent p-0 text-[14px] shadow-none placeholder:text-[#5a6560] focus-visible:ring-0 md:text-[14px]"
          placeholder="Search orders, customers, products, or order # ..."
          aria-label="Search orders, customers, products, or order #"
        />
        <kbd className="pointer-events-none hidden h-[22px] shrink-0 items-center rounded border border-[#ccd] bg-white px-[7px] text-[12px] font-medium leading-none whitespace-nowrap sm:inline-flex">
          ⌘&nbsp;K
        </kbd>
      </label>

      <div className="ml-auto flex items-center gap-2 sm:gap-3">
        <button type="button" className="relative mr-1 text-[#1b2320]" aria-label="Notifications">
          <Bell className="h-[22px] w-[22px]" strokeWidth={1.7} />
          <span className="absolute -right-2 -top-2 grid h-[15px] w-[15px] place-items-center rounded-full bg-[#e11] text-[9px] font-bold text-white">
            3
          </span>
        </button>
        <Separator orientation="vertical" className="hidden h-[26px] sm:block" />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex items-center gap-3 text-[14px] font-bold text-[#1b2320] outline-none"
            >
              <Avatar className="h-[30px] w-[30px] bg-[#0f5a22] text-white">
                <AvatarFallback className="bg-[#0f5a22] text-white">
                  <User className="h-4 w-4" />
                </AvatarFallback>
              </Avatar>
              <span className="hidden sm:inline">Admin</span>
              <ChevronDown className="h-4 w-4" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={onLogout}>Log out</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
