"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { BilvaLogo } from "./bilva-logo";
import { BilvaSearchOverlay } from "./bilva-search-overlay";
import { BilvaBagQuickView } from "./bilva-bag-quick-view";
import { BilvaWishlistQuickView } from "./bilva-wishlist-quick-view";
import { useBilvaBag } from "@/lib/bilva-bag-store";
import { useBilvaWishlist } from "@/lib/bilva-wishlist-store";
import {
  Search,
  User,
  Heart,
  ShoppingBag,
  ChevronDown,
  LogOut,
  Menu,
  X,
} from "lucide-react";

import { LOGIN_PATH, SEARCH_PATH, WISHLIST_PATH } from "@/lib/bilva-collection-routes";
import { useCustomerSession } from "@/lib/bilva-customer-session-context";
import {
  NAV_ACCOUNT_MENU,
  type NavMenuChipGroup,
  type NavMenuFeature,
  type NavMenuItem,
} from "@/data/bilva/navigation";
import { BILVA_SITE_SHELL_CLASS } from "@/lib/bilva-site-shell";
import { cn } from "@/lib/utils";
import { navItemHasDropdown, resolveNavAnnouncement } from "@/lib/bilva-cms-nav";
import type { BilvaNavCmsPayload } from "@/lib/bilva-landing-page-props";
import { useBilvaGlobalCms } from "@/lib/bilva-nav-context";

// Width and divider placement for the three link columns, matching the original mega-menu layout.
/** Chip group (e.g. weights): show up to 4; only use Show all when there are more than 4. */
function NavChipGroup({
  group,
  variant,
  onNavigate,
}: {
  group: NavMenuChipGroup;
  variant: "desktop" | "mobile";
  onNavigate: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const maxPlain = 4;
  const preview = group.chips.slice(0, maxPlain);
  const collapsible = group.chips.length > maxPlain;
  const visible = collapsible && !expanded ? preview : group.chips;
  const toggle = collapsible ? (
    <button
      type="button"
      onClick={() => setExpanded((open) => !open)}
      aria-expanded={expanded}
      className={
        variant === "desktop"
          ? "mt-2 cursor-pointer font-sans text-[12px] font-medium text-[#387C71] underline underline-offset-2 hover:text-[#0A2D23]"
          : "mt-1 block cursor-pointer pl-2 py-0.5 text-[13px] font-medium text-[#387C71] underline underline-offset-2"
      }
    >
      {expanded ? "Show less" : "Show all"}
    </button>
  ) : null;

  if (variant === "mobile") {
    return (
      <div>
        {group.label ? (
          <p className="font-semibold text-[#387C71] text-[11px] uppercase tracking-wider">{group.label}</p>
        ) : null}
        {visible.map((chip) => (
          <Link
            key={`${chip.label}-${chip.href}`}
            href={chip.href}
            className="block pl-2 py-0.5"
            onClick={onNavigate}
          >
            {chip.label}
          </Link>
        ))}
        {toggle}
      </div>
    );
  }

  return (
    <div>
      {group.label ? (
        <p className="text-[12px] font-medium text-[#444444] mb-1.5">{group.label}:</p>
      ) : null}
      <div className="flex flex-wrap gap-1.5">
        {visible.map((chip) => (
          <Link
            key={`${chip.label}-${chip.href}`}
            href={chip.href}
            onClick={onNavigate}
            className="px-2.5 py-0.5 text-[11.5px] font-sans rounded-[4px] border border-[#DDD5C7] bg-[#FFFFFF] text-[#333333] hover:border-[#387C71] hover:text-[#387C71] transition-colors cursor-pointer"
          >
            {chip.label}
          </Link>
        ))}
      </div>
      {toggle}
    </div>
  );
}

const MEGA_COLUMN_CLASSES = [
  "w-[18%] pr-4",
  "w-[18%] border-l border-[#EFEAE2] pl-6 pr-4",
  "w-[28%] border-l border-[#EFEAE2] pl-6 pr-4",
] as const;

function MegaMenuFeatureCard({
  feature,
  onNavigate,
}: {
  feature: NavMenuFeature;
  onNavigate: () => void;
}) {
  return (
    <Link
      href={feature.href}
      className="group relative block w-full aspect-[342/160] overflow-hidden rounded-[6px] border border-[#E8E1D5] transition-opacity hover:opacity-95"
      onClick={onNavigate}
    >
      <Image
        src={feature.imageSrc}
        alt={feature.imageAlt}
        fill
        className="object-cover object-[72%_50%]"
        sizes="(min-width: 1024px) 36vw, 100vw"
        unoptimized={/^https?:\/\//.test(feature.imageSrc)}
        priority
      />
      <div className="absolute inset-0 flex flex-col justify-center px-5 py-4 sm:px-6">
        <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#B08A4A]">
          {feature.eyebrow}
        </p>
        <div className="mt-1.5 h-px w-10 bg-[#D4C4A8]" />
        <p className="mt-2 max-w-[11.5rem] font-serif text-[17px] leading-[1.25] tracking-[-0.01em] text-[#2C2C2C]">
          {feature.headline}
        </p>
        <span className="mt-3 text-[12px] font-medium text-[#387C71] transition-colors group-hover:underline">
          {feature.cta} →
        </span>
      </div>
    </Link>
  );
}

export function BilvaNavbar({
  data,
}: {
  data?: BilvaNavCmsPayload | null;
} = {}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, ready, logout } = useCustomerSession();
  const frameClass = BILVA_SITE_SHELL_CLASS;
  // Menu is strictly CLOSED by default on site load
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [isBagOpen, setIsBagOpen] = useState(false);
  const { items: bagStoreItems, count: bagCount, remove: removeBagItem } = useBilvaBag();
  const bagItems = bagStoreItems.map((item) => ({
    id: item.id,
    title: item.title,
    quantity: item.quantity,
    href: item.href,
    image: item.image,
    alt: item.alt,
  }));
  const [isWishlistOpen, setIsWishlistOpen] = useState(false);
  const { items: wishlistItems, remove: removeWishlistItem } = useBilvaWishlist();
  const [isAccountOpen, setIsAccountOpen] = useState(false);
  const navRef = useRef<HTMLDivElement>(null);
  const accountAnchorRef = useRef<HTMLDivElement>(null);
  const wishlistAnchorRef = useRef<HTMLDivElement>(null);
  const bagAnchorRef = useRef<HTMLDivElement>(null);
  const searchTriggerRef = useRef<HTMLButtonElement>(null);
  const searchDesktopPanelRef = useRef<HTMLDivElement>(null);
  const searchMobilePanelRef = useRef<HTMLDivElement>(null);
  const megaMenuRef = useRef<HTMLDivElement>(null);
  const navMenuBarRef = useRef<HTMLElement>(null);

  const isFlyoutOpen =
    isSearchOpen || isWishlistOpen || isBagOpen || isAccountOpen || openMenu !== null;

  const closeAllFlyouts = () => {
    setOpenMenu(null);
    setIsSearchOpen(false);
    setIsWishlistOpen(false);
    setIsBagOpen(false);
    setIsAccountOpen(false);
  };

  // Close flyouts when clicking outside their panels (including header chrome beside the card)
  useEffect(() => {
    function handlePointerDown(event: PointerEvent) {
      const target = event.target as Node;

      if (navRef.current && !navRef.current.contains(target)) {
        setIsMobileMenuOpen(false);
        if (openMenu) setOpenMenu(null);
      }

      if (isAccountOpen && accountAnchorRef.current && !accountAnchorRef.current.contains(target)) {
        setIsAccountOpen(false);
      }
      if (isWishlistOpen && wishlistAnchorRef.current && !wishlistAnchorRef.current.contains(target)) {
        setIsWishlistOpen(false);
      }
      if (isBagOpen && bagAnchorRef.current && !bagAnchorRef.current.contains(target)) {
        setIsBagOpen(false);
      }

      if (isSearchOpen) {
        const inSearch =
          searchTriggerRef.current?.contains(target) ||
          searchDesktopPanelRef.current?.contains(target) ||
          searchMobilePanelRef.current?.contains(target);
        if (!inSearch) setIsSearchOpen(false);
      }

      if (openMenu) {
        const inMega =
          megaMenuRef.current?.contains(target) || navMenuBarRef.current?.contains(target);
        if (!inMega) setOpenMenu(null);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [isAccountOpen, isWishlistOpen, isBagOpen, isSearchOpen, openMenu]);

  // Close on Escape key
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        closeAllFlyouts();
        setIsMobileMenuOpen(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const handleMenuClick = (menuName: string, hasDropdown: boolean) => {
    setIsSearchOpen(false);
    setIsWishlistOpen(false);
    setIsBagOpen(false);
    setIsAccountOpen(false);
    if (!hasDropdown) {
      setOpenMenu(null);
      return;
    }
    setOpenMenu((prev) => (prev === menuName ? null : menuName));
  };

  const openSearch = () => {
    setOpenMenu(null);
    setIsWishlistOpen(false);
    setIsBagOpen(false);
    setIsAccountOpen(false);
    setIsSearchOpen(true);
  };

  const closeSearch = () => {
    setIsSearchOpen(false);
  };

  const toggleAccount = () => {
    setOpenMenu(null);
    closeSearch();
    setIsWishlistOpen(false);
    setIsBagOpen(false);
    setIsAccountOpen((open) => !open);
  };

  const closeAccount = () => setIsAccountOpen(false);

  const handleLogout = async (loginHref: string) => {
    closeAccount();
    setIsMobileMenuOpen(false);
    setOpenMenu(null);
    await logout();
    router.push(loginHref);
  };

  const toggleWishlist = () => {
    setOpenMenu(null);
    closeSearch();
    setIsBagOpen(false);
    setIsAccountOpen(false);
    setIsWishlistOpen((open) => !open);
  };

  const closeWishlist = () => setIsWishlistOpen(false);

  const toggleBag = () => {
    setOpenMenu(null);
    closeSearch();
    setIsWishlistOpen(false);
    setIsAccountOpen(false);
    setIsBagOpen((open) => !open);
  };

  const closeBag = () => setIsBagOpen(false);

  const submitSearch = () => {
    const q = searchQuery.trim();
    closeSearch();
    router.push(q ? `${SEARCH_PATH}?q=${encodeURIComponent(q)}` : SEARCH_PATH);
  };

  const { nav: siteNav, searchOverlay, categories } = useBilvaGlobalCms();
  const navData = data ?? siteNav;
  const roots = categories.filter(c => !c.parentId);
  const menuList: NavMenuItem[] = [
    { label: "Shop all", href: "/search", columns: [
      { title: "Categories", links: roots },
      { title: "Subcategories", links: categories.filter(c => c.parentId) },
    ].filter(column => column.links.length) },
    ...roots.slice(0, 5).map(c => ({
      label: c.label, href: c.href,
      columns: [{ title: c.label, links: categories.filter(child => child.parentId === c.pub_id) }]
        .filter(column => column.links.length),
    })),
  ];
  const announcement = resolveNavAnnouncement(navData);
  const openItem = menuList.find((item) => item.label === openMenu) ?? null;
  const brandHref = navData?.brandHref ?? "/";
  const brandLabel = navData?.brandLabel ?? "BILVA Home";

  return (
    <div ref={navRef} className="w-full relative z-50 select-none">
      {isFlyoutOpen && (
        <button
          type="button"
          className="fixed inset-0 z-[45] cursor-default bg-black/15"
          aria-label="Close menu"
          onClick={closeAllFlyouts}
        />
      )}

      <div className="w-full">
      {/* 1. TOP ANNOUNCEMENT BAR */}
      {announcement ? (
        <div className="bilva-announce">
          <p className="bilva-announce__text">{announcement}</p>
        </div>
      ) : null}

      {/* 2. MAIN HEADER (Tier 1 + Tier 2) */}
      <header className="w-full bg-[#FAF8F5] border-b border-[#EAE6DF] relative">
        <div className={frameClass}>
          {/* TIER 1: Mobile = centered logo; Desktop = logo left + utilities right */}
          <div className="relative flex items-center justify-between h-[72px] sm:h-[80px] md:h-[86px]">
            {/* Mobile hamburger */}
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="relative z-10 p-2.5 -ml-1 min-h-11 min-w-11 flex items-center justify-center text-[#0A2D23] lg:hidden hover:opacity-75 focus:outline-none cursor-pointer"
              aria-label="Toggle navigation menu"
            >
              {isMobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
            </button>

            {/* Exact BILVA Logo — centered on mobile, left on desktop */}
            <Link
              href={brandHref}
              className="absolute left-1/2 top-1/2 z-[1] flex -translate-x-1/2 -translate-y-1/2 items-center cursor-pointer lg:static lg:left-auto lg:top-auto lg:z-auto lg:mr-auto lg:translate-x-0 lg:translate-y-0"
              aria-label={brandLabel}
            >
              <BilvaLogo variant="navbar" />
            </Link>

            {/* Right utilities: Search | Account | Wishlist | Bag.
                z-[60] keeps these menus above the flyout dim layer (z-[45]). */}
            <div className="relative z-[60] ml-auto flex items-center gap-3 sm:gap-4 text-[#0A2D23]">
              {/* Search */}
              <button
                ref={searchTriggerRef}
                type="button"
                onClick={openSearch}
                className={`inline-flex min-h-11 cursor-pointer items-center gap-2 sm:gap-2.5 rounded-md px-1 py-1 font-sans text-[16px] sm:text-[17px] font-medium tracking-[0.02em] transition-colors ${
                  isSearchOpen ? "text-[#0A2D23]" : "text-[#0A2D23] hover:text-[#A67C44]"
                }`}
                aria-label="Search"
                aria-expanded={isSearchOpen}
                aria-haspopup="dialog"
              >
                <Search size={22} strokeWidth={1.6} aria-hidden />
                <span className="hidden sm:inline">Search</span>
              </button>

              <span className="hidden h-6 w-px bg-[#C5A059]/80 sm:block" aria-hidden />

              {/* Account / User — My Bilva menu + logout */}
              <div ref={accountAnchorRef} className="relative">
                <button
                  type="button"
                  onClick={toggleAccount}
                  className={`inline-flex min-h-11 cursor-pointer items-center gap-2 sm:gap-2.5 rounded-md px-1 py-1 font-sans text-[16px] sm:text-[17px] font-medium tracking-[0.02em] transition-colors ${
                    isAccountOpen ? "text-[#0A2D23]" : "text-[#0A2D23] hover:text-[#A67C44]"
                  }`}
                  aria-label="Account menu"
                  aria-expanded={isAccountOpen}
                  aria-haspopup="menu"
                >
                  <User size={22} strokeWidth={1.6} aria-hidden />
                  <span className="hidden max-w-[9rem] truncate sm:inline">{ready && user ? user.name : "Account"}</span>
                </button>
                {isAccountOpen ? (
                  <div
                    className="absolute right-0 top-full z-[70] mt-3 w-[16.74rem] overflow-hidden rounded-[8px] border border-[#E2DDD5] bg-white shadow-[0_14px_34px_rgba(0,0,0,0.1)] animate-in fade-in slide-in-from-top-1 duration-150"
                    role="menu"
                    aria-label="Account"
                  >
                    <div
                      className="pointer-events-none absolute -top-[7px] right-5 h-3.5 w-3.5 rotate-45 border-l border-t border-[#E2DDD5] bg-white"
                      aria-hidden
                    />
                    <div className="border-b border-[#EFEAE2] px-4 py-3.5">
                      <p className="font-sans text-[19px] font-bold uppercase tracking-[0.06em] text-[#0A2D23]">
                        {user ? "My Bilva" : "Account"}
                      </p>
                      {user ? (
                        <p className="mt-1 truncate font-sans text-[14px] font-semibold normal-case tracking-normal text-[#387C71]">
                          {user.name}
                        </p>
                      ) : null}
                    </div>
                    <ul className="py-1.5">
                      {!ready ? (
                        <li className="px-4 py-3 font-sans text-[16px] font-semibold text-[#5a6560]">
                          Checking your account…
                        </li>
                      ) : user
                        ? NAV_ACCOUNT_MENU.map((item) => (
                            <li key={item.id}>
                              {item.isLogout ? (
                                <div className="mt-1 border-t border-[#EFEAE2] pt-1">
                                  <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => void handleLogout(item.href)}
                                    className="flex w-full items-center gap-2.5 px-4 py-3 text-left font-sans text-[20px] font-semibold text-[#8B3A2F] transition-colors hover:bg-[#F7F3EC]"
                                  >
                                    <LogOut size={22} strokeWidth={2} aria-hidden />
                                    {item.label}
                                  </button>
                                </div>
                              ) : (
                                <Link
                                  href={item.href}
                                  role="menuitem"
                                  onClick={closeAccount}
                                  className="block px-4 py-3 font-sans text-[20px] font-semibold text-[#0A2D23] transition-colors hover:bg-[#F7F3EC] hover:text-[#387C71]"
                                >
                                  {item.label}
                                </Link>
                              )}
                            </li>
                          ))
                        : (
                          <>
                            <li>
                              <Link
                                href={LOGIN_PATH}
                                role="menuitem"
                                onClick={closeAccount}
                                className="block px-4 py-3 font-sans text-[20px] font-semibold text-[#0A2D23] transition-colors hover:bg-[#F7F3EC] hover:text-[#387C71]"
                              >
                                Sign in
                              </Link>
                            </li>
                            <li>
                              <Link
                                href={`${LOGIN_PATH}?mode=signup`}
                                role="menuitem"
                                onClick={closeAccount}
                                className="block px-4 py-3 font-sans text-[20px] font-semibold text-[#0A2D23] transition-colors hover:bg-[#F7F3EC] hover:text-[#387C71]"
                              >
                                Create account
                              </Link>
                            </li>
                          </>
                        )}
                    </ul>
                  </div>
                ) : null}
              </div>

              {/* Wishlist quick view */}
              {/* Desktop only: on mobile the wishlist lives in the menu panel */}
              <div ref={wishlistAnchorRef} className="relative hidden lg:block">
                <button
                  type="button"
                  onClick={toggleWishlist}
                  className={`flex h-12 w-12 cursor-pointer items-center justify-center rounded-full border transition-colors ${
                    isWishlistOpen
                      ? "border-[#A67C44] bg-[#F7F1E6] text-[#0A2D23]"
                      : "border-[#C5A059] text-[#0A2D23] hover:border-[#A67C44] hover:bg-[#FAF6EF]"
                  }`}
                  aria-label={
                    wishlistItems.length > 0
                      ? `View wishlist, ${wishlistItems.length} items`
                      : "View wishlist"
                  }
                  aria-expanded={isWishlistOpen}
                  aria-haspopup="dialog"
                >
                  <Heart
                    size={22}
                    strokeWidth={1.6}
                    className={wishlistItems.length > 0 ? "fill-[#0A2D23]/10" : undefined}
                  />
                </button>
                {isWishlistOpen && (
                  <div className="absolute right-0 top-full z-[70] mt-3">
                    <BilvaWishlistQuickView
                      items={wishlistItems}
                      onRemove={removeWishlistItem}
                      onClose={closeWishlist}
                    />
                  </div>
                )}
              </div>

              {/* Bag quick view */}
              <div ref={bagAnchorRef} className="relative">
                <button
                  type="button"
                  onClick={toggleBag}
                  className={`relative flex h-12 w-12 cursor-pointer items-center justify-center rounded-full border transition-colors ${
                    isBagOpen
                      ? "border-[#A67C44] bg-[#F7F1E6] text-[#0A2D23]"
                      : "border-[#C5A059] text-[#0A2D23] hover:border-[#A67C44] hover:bg-[#FAF6EF]"
                  }`}
                  aria-label={bagCount > 0 ? `Your bag, ${bagCount} items` : "Your bag"}
                  aria-expanded={isBagOpen}
                  aria-haspopup="dialog"
                >
                  <ShoppingBag size={22} strokeWidth={1.6} />
                  <span className="absolute -right-1 -top-1 flex h-[20px] min-w-[20px] items-center justify-center rounded-full bg-[#C5A059] px-1 font-sans text-[11px] font-semibold leading-none text-white">
                    {bagCount > 9 ? "9+" : bagCount}
                  </span>
                </button>
                {isBagOpen && (
                  <div className="absolute right-0 top-full z-[70] mt-3">
                    <BilvaBagQuickView items={bagItems} onRemove={removeBagItem} onClose={closeBag} />
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* 1px Horizontal Divider Line */}
        <div className="w-full h-[1px] bg-[#EAE6DF]" />

        {/* TIER 2: Centered Navigation Categories Row (Desktop) */}
        <div className={cn("hidden lg:block", frameClass)}>
          <nav ref={navMenuBarRef} className="flex items-center justify-center gap-12 xl:gap-16 h-[58px] relative">
            {menuList.map((item) => {
              const isOpen = openMenu === item.label;
              const isRouteActive =
                item.href === "/"
                  ? pathname === "/"
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);

              return (
                <div key={item.label} className="relative h-full flex items-center">
                  <div
                    className={cn(
                      "relative inline-flex items-center gap-1.5 text-[17px] xl:text-[18px] font-sans tracking-[0.02em] h-full px-2",
                      isOpen || isRouteActive
                        ? "text-[#0A2D23] font-semibold"
                        : "text-[#283832]",
                    )}
                  >
                    <Link
                      href={item.href}
                      onClick={() => setOpenMenu(null)}
                      className="hover:text-[#0A2D23] transition-colors cursor-pointer"
                    >
                      {item.label}
                    </Link>
                    {navItemHasDropdown(item) ? (
                      <button
                        type="button"
                        onClick={() => handleMenuClick(item.label, true)}
                        className="inline-flex items-center justify-center p-0.5 cursor-pointer hover:text-[#0A2D23]"
                        aria-label={`${isOpen ? "Close" : "Open"} ${item.label} menu`}
                        aria-expanded={isOpen}
                      >
                        <ChevronDown
                          size={16}
                          className={cn(
                            "text-[#556961] transition-transform duration-200",
                            isOpen && "rotate-180 text-[#B58E3F]",
                          )}
                        />
                      </button>
                    ) : null}
                    {(isOpen || isRouteActive) && (
                      <span className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-[#0A2D23]" />
                    )}
                  </div>
                </div>
              );
            })}
          </nav>
        </div>

        {/* 3. EXACT MEGA DROPDOWN PANELS (Only opens when user clicks a menu item) */}
        {isSearchOpen && (
          <>
            <div className="pointer-events-none absolute left-0 right-0 top-full z-[60] w-full bg-transparent pt-1">
              <div className={cn("pointer-events-none", frameClass)}>
                <div ref={searchDesktopPanelRef} className="pointer-events-auto">
                  <BilvaSearchOverlay
                    query={searchQuery}
                    onQueryChange={setSearchQuery}
                    onClose={closeSearch}
                    onSubmit={submitSearch}
                    data={searchOverlay}
                  />
                </div>
              </div>
            </div>
          </>
        )}

        {openMenu && !isSearchOpen && (
          <div className="pointer-events-none absolute left-0 right-0 top-full z-50 hidden w-full bg-transparent pt-1 lg:block">
            <div className={cn("pointer-events-none", frameClass)}>
              <div
                ref={megaMenuRef}
                className="pointer-events-auto w-full rounded-[6px] border border-[#E2DDD5] bg-[#FFFFFF] px-6 pt-5 pb-3.5 shadow-[0_16px_36px_rgba(0,0,0,0.08)] animate-in fade-in slide-in-from-top-1 duration-150"
              >
                {openItem && navItemHasDropdown(openItem) && (
                  <div>
                    <div className="flex items-start justify-between">
                      {(openItem.columns ?? []).map((column, index) => (
                        <div key={`${column.title}-${index}`} className={MEGA_COLUMN_CLASSES[index] ?? MEGA_COLUMN_CLASSES[2]}>
                          <div className="inline-flex flex-col">
                            <h4 className="text-[12.5px] font-serif font-semibold tracking-[0.06em] text-[#387C71] uppercase">
                              {column.title}
                            </h4>
                            <div className="w-full h-[1px] bg-[#E8DFD0] mt-1.5 mb-3" />
                          </div>
                          {column.links?.length ? (
                            <ul className="space-y-2 text-[13px] text-[#333333]">
                              {column.links.map((link) => (
                                <li key={`${link.label}-${link.href}`}>
                                  <Link
                                    href={link.href}
                                    className="block hover:text-[#387C71] hover:underline transition-colors"
                                    onClick={() => setOpenMenu(null)}
                                  >
                                    {link.label}
                                  </Link>
                                </li>
                              ))}
                            </ul>
                          ) : null}
                          {column.chipGroups?.map((group, groupIndex) => (
                            <div key={`${group.label}-${groupIndex}`} className={groupIndex > 0 ? "mt-3" : undefined}>
                              <NavChipGroup group={group} variant="desktop" onNavigate={() => setOpenMenu(null)} />
                            </div>
                          ))}
                        </div>
                      ))}

                      {openItem.feature ? (
                        <div className="w-[36%] pl-4 flex items-center justify-end">
                          <MegaMenuFeatureCard feature={openItem.feature} onNavigate={() => setOpenMenu(null)} />
                        </div>
                      ) : null}
                    </div>

                    {openItem.bottomLinks?.length ? (
                      <div className="mt-4 pt-2.5 border-t border-[#EFEAE2] flex items-center gap-3 text-[12.5px] text-[#387C71]">
                        {openItem.bottomLinks.map((link, index) => (
                          <span key={`${link.label}-${link.href}`} className="contents">
                            {index > 0 ? <span className="text-[#C7BCAB]">|</span> : null}
                            <Link
                              href={link.href}
                              className="hover:underline font-medium"
                              onClick={() => setOpenMenu(null)}
                            >
                              {link.label}
                            </Link>
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </header>

      {/* 4. MOBILE SEARCH (full-width panel below header) */}
      {isSearchOpen && (
        <div
          ref={searchMobilePanelRef}
          className="relative z-[60] border-b border-[#E2DDD5] bg-[#FAF8F5] px-4 py-3 lg:hidden"
        >
          <BilvaSearchOverlay
            query={searchQuery}
            onQueryChange={setSearchQuery}
            onClose={closeSearch}
            onSubmit={submitSearch}
            data={searchOverlay}
          />
        </div>
      )}

      {/* 5. MOBILE ACCORDION MENU */}
      {isMobileMenuOpen && (
        <div className="lg:hidden w-full bg-[#FFFFFF] border-b border-[#E8DFC9] px-6 py-5 shadow-xl animate-in slide-in-from-top-2 duration-150">
          <div className="space-y-4">
            {menuList.map((item) => (
              <div key={item.label} className="border-b border-[#F0ECE1] pb-3 last:border-b-0">
                <div className="flex items-center justify-between font-serif text-[15px] text-[#0A2D23] font-medium py-1">
                  <Link
                    href={item.href}
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      setOpenMenu(null);
                    }}
                    className="cursor-pointer"
                  >
                    {item.label}
                  </Link>
                  {navItemHasDropdown(item) ? (
                    <button
                      type="button"
                      onClick={() => handleMenuClick(item.label, true)}
                      className="p-1 cursor-pointer"
                      aria-label={`${openMenu === item.label ? "Close" : "Open"} ${item.label} menu`}
                    >
                      <ChevronDown
                        size={15}
                        className={`text-[#B89248] transition-transform duration-200 ${
                          openMenu === item.label ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                  ) : null}
                </div>

                {navItemHasDropdown(item) && openMenu === item.label && (
                  <div className="mt-2.5 pl-3 border-l-2 border-[#B89248] space-y-2 text-[13px] text-[#333333]">
                    {(item.columns ?? []).map((column, index) => {
                      return (
                        <div key={`${column.title}-${index}`} className={index > 0 ? "mt-2" : undefined}>
                          {column.title ? (
                            <p className="font-semibold text-[#387C71] text-[11px] uppercase tracking-wider">
                              {column.title}
                            </p>
                          ) : null}
                          {column.links?.map((link) => (
                            <Link
                              key={`${link.label}-${link.href}`}
                              href={link.href}
                              className="block pl-2 py-0.5"
                              onClick={() => setIsMobileMenuOpen(false)}
                            >
                              {link.label}
                            </Link>
                          ))}
                          {!column.links?.length
                            ? (column.chipGroups ?? []).map((group, groupIndex) => (
                                <div key={`${group.label}-${groupIndex}`} className={groupIndex > 0 ? "mt-2" : undefined}>
                                  <NavChipGroup group={group} variant="mobile" onNavigate={() => setIsMobileMenuOpen(false)} />
                                </div>
                              ))
                            : null}
                        </div>
                      );
                    })}
                    {item.feature ? (
                      <Link
                        href={item.feature.href}
                        className="block py-0.5 font-medium text-[#387C71]"
                        onClick={() => setIsMobileMenuOpen(false)}
                      >
                        {item.feature.cta} →
                      </Link>
                    ) : null}
                  </div>
                )}
              </div>
            ))}

            <Link
              href={WISHLIST_PATH}
              onClick={() => setIsMobileMenuOpen(false)}
              className="mt-1 flex items-center justify-between border-t border-[#F0ECE1] py-3 font-serif text-[15px] font-medium text-[#0A2D23]"
              aria-label={
                wishlistItems.length > 0
                  ? `Wishlist, ${wishlistItems.length} items`
                  : "Wishlist"
              }
            >
              <span className="flex items-center gap-2.5">
                <Heart size={18} strokeWidth={1.6} aria-hidden />
                Wishlist
              </span>
              {wishlistItems.length > 0 ? (
                <span className="rounded-full bg-[#C5A059] px-2 py-0.5 font-sans text-[11px] font-semibold leading-none text-white">
                  {wishlistItems.length}
                </span>
              ) : null}
            </Link>

            <div className="mt-3 border-t border-[#EFEAE2] pt-3">
              <p className="mb-1.5 font-serif text-[12px] font-semibold uppercase tracking-[0.06em] text-[#387C71]">
                {user ? user.name : "Account"}
              </p>
              {user ? (
                NAV_ACCOUNT_MENU.map((item) =>
                  item.isLogout ? (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => void handleLogout(item.href)}
                      className="block w-full py-1.5 text-left text-[14px] font-medium text-[#8B3A2F]"
                    >
                      {item.label}
                    </button>
                  ) : (
                    <Link
                      key={item.id}
                      href={item.href}
                      className="block py-1.5 text-[14px] text-[#333333]"
                      onClick={() => setIsMobileMenuOpen(false)}
                    >
                      {item.label}
                    </Link>
                  ),
                )
              ) : ready ? (
                <>
                  <Link
                    href={LOGIN_PATH}
                    className="block py-1.5 text-[14px] text-[#333333]"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    Sign in
                  </Link>
                  <Link
                    href={`${LOGIN_PATH}?mode=signup`}
                    className="block py-1.5 text-[14px] text-[#333333]"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    Create account
                  </Link>
                </>
              ) : (
                <p className="py-1.5 text-[14px] text-[#333333]">Checking your account…</p>
              )}
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
