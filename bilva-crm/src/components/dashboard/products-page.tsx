"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type ButtonHTMLAttributes } from "react";
import { toast } from "sonner";
import {
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  ClipboardList,
  Columns3,
  Download,
  Filter,
  Info,
  Layers,
  Plus,
  Search,
  TriangleAlert,
  Truck,
} from "lucide-react";
import {
  PRODUCT_CHECKLIST,
  formatProductPrice,
  needsAttention,
  type ProductRow,
  type ProductThumb,
} from "@/components/dashboard/products-data";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { exportProducts, listCategories, listProducts, type CrmCategory } from "@/lib/crm-api";
import { cn } from "@/lib/utils";

const STAT_ICONS = {
  layers: Layers,
  check: CheckCircle2,
  alert: TriangleAlert,
  truck: Truck,
} as const;

type ProductStat = { label: string; value: string; icon: string; warn?: boolean };

function ProductThumbMark({ thumb, coverUrl }: { thumb: ProductThumb; coverUrl?: string | null }) {
  if (coverUrl) {
    return (
      <img
        src={coverUrl}
        alt=""
        className="h-14 w-14 rounded-md border border-[#e4e8e5] object-cover"
      />
    );
  }
  if (thumb === "gbar" || thumb === "sbar") {
    const gold = thumb === "gbar";
    return (
      <div className="grid h-14 w-14 place-items-center rounded-md border border-[#e4e8e5] bg-[#f3f5f4]">
        <div
          className={cn(
            "flex h-11 w-8 flex-col items-center justify-center rounded-[3px] text-[7px] font-bold leading-tight",
            gold
              ? "bg-[linear-gradient(135deg,#fbe58f,#e8b92f_50%,#b98411)] text-[#a8740b]"
              : "bg-[linear-gradient(135deg,#f4f5f6,#b4b8bb)] text-[#868b8f]",
          )}
        >
          <span>{gold ? "GOLD" : "SILVER"}</span>
          <span>{gold ? "10 g" : "100 g"}</span>
        </div>
      </div>
    );
  }

  if (thumb === "gift") {
    return (
      <div className="grid h-14 w-14 place-items-center rounded-md border border-[#e4e8e5] bg-[#f3f5f4]">
        <div className="relative h-10 w-10 rounded-[2px] bg-[#f4ecd8]">
          <div className="absolute inset-x-0 top-[28%] h-2 bg-[#e9dfc4]" />
          <div className="absolute inset-y-[28%] left-1/2 w-1.5 -translate-x-1/2 bg-[#1f6b3a]" />
        </div>
      </div>
    );
  }

  const styles: Record<"gcoin" | "scoin" | "rud" | "gem", string> = {
    gcoin: "bg-[radial-gradient(circle_at_35%_30%,#fbe28a,#d9a21f_60%,#a9740d)] text-[#8a5a08]",
    scoin: "bg-[radial-gradient(circle_at_35%_30%,#fafafa,#c4c7c9_60%,#8f9295)] text-[#7a7e82]",
    rud: "bg-[radial-gradient(circle_at_35%_30%,#b9743c,#8a4a20_60%,#4f2810)] text-[#2c1307]",
    gem: "bg-[radial-gradient(circle_at_35%_30%,#ff5a6a,#d1132d_55%,#7f0a1c)] text-white",
  };

  return (
    <div className="grid h-14 w-14 place-items-center rounded-md border border-[#e4e8e5] bg-[#f3f5f4]">
      <div
        className={cn(
          "grid h-11 w-11 place-items-center rounded-full text-[18px] font-bold",
          styles[thumb],
        )}
      >
        {thumb === "rud" ? "•" : "ॐ"}
      </div>
    </div>
  );
}

export function ProductsPage() {
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [stats, setStats] = useState<ProductStat[]>([]);
  const [totalProducts, setTotalProducts] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [categoryOptions, setCategoryOptions] = useState<CrmCategory[]>([]);
  const [publication, setPublication] = useState("all");
  const [stockStatus, setStockStatus] = useState("all");
  const [moreFilter, setMoreFilter] = useState("all");
  const [selected, setSelected] = useState<string[]>([]);
  const [pageSize, setPageSize] = useState(25);
  const [page, setPage] = useState(1);
  const [tipOpen, setTipOpen] = useState(false);
  const [visibleCols, setVisibleCols] = useState({
    inv: true,
    price: true,
    ship: true,
    doc: true,
  });
  const [checklist, setChecklist] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const handle = window.setTimeout(() => setDebouncedQuery(query), 300);
    return () => window.clearTimeout(handle);
  }, [query]);

  useEffect(() => {
    void listCategories()
      .then((res) => setCategoryOptions(res.items.filter((item) => item.enabled)))
      .catch(() => setCategoryOptions([]));
  }, []);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const result = await listProducts({
        q: debouncedQuery || undefined,
        category: category === "all" ? undefined : category,
        status:
          publication === "all" ? undefined : publication === "published" ? "Published" : "Draft",
        lowStockOnly: stockStatus === "low stock" ? true : undefined,
        documentation: moreFilter === "needs attention" ? "Needs certificate" : undefined,
        page,
        perPage: pageSize,
      });
      setProducts(result.items);
      setStats(result.stats);
      setTotalProducts(result.total);
      setTotalPages(Math.max(1, result.pages));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load products");
    } finally {
      setLoading(false);
    }
  }, [category, debouncedQuery, moreFilter, page, pageSize, publication, stockStatus]);

  useEffect(() => {
    void fetchProducts();
  }, [fetchProducts]);

  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      if (stockStatus === "available" && product.stock <= (product.lowStockAt ?? 10)) return false;
      if (moreFilter === "live-rate price" && product.priceType !== "Live-rate") return false;
      if (moreFilter === "fixed price" && product.priceType !== "Fixed") return false;
      if (moreFilter === "needs attention" && !needsAttention(product)) return false;
      return true;
    });
  }, [moreFilter, products, stockStatus]);

  const needingCompletion = useMemo(
    () =>
      products
        .filter((p) => needsAttention(p))
        .slice(0, 6)
        .map((p) => ({
          id: p.id,
          sku: p.sku,
          name: p.name,
          thumb: p.thumb,
          coverUrl: p.coverUrl,
          issueTitle:
            p.documentation === "Needs certificate" ? "Missing certificate" : "Incomplete data",
          issueDetail:
            p.hsn === "Missing"
              ? "HSN code is missing."
              : p.documentation === "Needs certificate"
                ? "Upload purity or authenticity certificate."
                : "Shipping or invoice fields need review.",
          tone: p.hsn === "Missing" ? ("bad" as const) : ("warn" as const),
        })),
    [products],
  );

  const currentPage = Math.min(page, totalPages);
  const pageStart = totalProducts === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const pageEnd = Math.min(currentPage * pageSize, totalProducts);
  const pagedProducts = filteredProducts;

  async function handleExportProducts() {
    try {
      await exportProducts();
      toast.success("Products export started");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Export failed");
    }
  }

  const allSelected =
    pagedProducts.length > 0 && pagedProducts.every((product) => selected.includes(product.sku));

  function toggleAll(checked: boolean) {
    if (checked) {
      setSelected((current) => {
        const next = new Set(current);
        pagedProducts.forEach((product) => next.add(product.sku));
        return Array.from(next);
      });
      return;
    }
    const pageIds = new Set(pagedProducts.map((product) => product.sku));
    setSelected((current) => current.filter((sku) => !pageIds.has(sku)));
  }

  function toggleOne(sku: string, checked: boolean) {
    setSelected((current) =>
      checked ? [...current, sku] : current.filter((value) => value !== sku),
    );
  }

  function resetFilters() {
    setQuery("");
    setCategory("all");
    setPublication("all");
    setStockStatus("all");
    setMoreFilter("all");
    setPage(1);
  }

  function showNeedsAttention() {
    setMoreFilter("needs attention");
    setPage(1);
  }

  return (
    <div className="flex min-w-0 flex-col px-3.5 pb-0 pt-4 sm:px-[19px]">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div>
          <h1 className="flex flex-wrap items-center gap-3.5 text-[28px] font-extrabold leading-[1.2] tracking-[-0.02em] text-[#1b2320] sm:text-[34px]">
            Products
            {!loading ? (
              <span className="rounded-[5px] bg-[#dff0d4] px-2.5 py-0.5 text-[12px] font-extrabold text-[#0b3d17]">
                LIVE
              </span>
            ) : null}
          </h1>
          <p className="mt-0.5 text-[15px] font-medium text-[#2b332f]">
            Manage items, stock and fulfilment information.
          </p>
        </div>
        <div className="flex flex-wrap gap-3.5">
          <Button
            type="button"
            variant="outline"
            onClick={() => void handleExportProducts()}
            className="h-[38px] gap-3 rounded-lg border-[#cfd6d0] bg-white px-5 text-[15px] font-bold text-[#1b2320]"
          >
            <Download className="h-5 w-5" strokeWidth={1.7} />
            Export products
          </Button>
          <Button
            asChild
            className="h-[38px] gap-3 rounded-lg bg-[#0f5a22] px-5 text-[15px] font-bold text-white shadow-[0_2px_6px_rgba(15,90,34,0.25)] hover:bg-[#0b4a1b]"
          >
            <Link href="/products/new">
              <Plus className="h-5 w-5" strokeWidth={1.7} />
              Add product
            </Link>
          </Button>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {(stats.length ? stats : [{ label: "Products", value: "—", icon: "layers" }]).map(
          (stat) => {
            const Icon = STAT_ICONS[stat.icon as keyof typeof STAT_ICONS] ?? Layers;
            return (
              <Card
                key={stat.label}
                className={cn(
                  "flex h-[88px] items-center gap-[18px] rounded-[10px] border-[#e3e7e0] px-5 shadow-[0_1px_4px_rgba(30,50,30,0.06)]",
                  stat.warn ? "text-[#c9791a]" : "text-[#0f5a22]",
                )}
              >
                <Icon className="h-[30px] w-[30px] shrink-0" strokeWidth={1.7} />
                <div>
                  <small className="block text-[15px] font-semibold text-[#2b332f]">
                    {stat.label}
                  </small>
                  <b className="mt-0.5 block text-[32px] font-extrabold leading-[1.1] text-[#1b2320]">
                    {stat.value}
                  </b>
                </div>
              </Card>
            );
          },
        )}
      </div>

      <Card className="mt-6 flex flex-col gap-3.5 rounded-[10px] border-[#e3e7e0] p-3 shadow-[0_1px_4px_rgba(30,50,30,0.06)] sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="flex h-9 min-w-[220px] flex-[1.6] items-center gap-3 rounded-lg border border-[#cfd6d0] bg-[#f4f5f2] px-3.5 text-[#444]">
            <Search className="h-[19px] w-[19px] shrink-0" strokeWidth={1.7} />
            <Input
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(1);
              }}
              placeholder="Search product name or SKU"
              className="h-auto border-0 bg-transparent p-0 text-[14px] shadow-none placeholder:text-[#444] focus-visible:ring-0"
            />
          </div>

          <Select
            value={category}
            onValueChange={(value) => {
              setCategory(value);
              setPage(1);
            }}
          >
            <SelectTrigger className="h-9 w-full rounded-lg border-[#cfd6d0] bg-white px-3.5 text-[13.5px] font-semibold shadow-none sm:w-[150px]">
              <SelectValue placeholder="Category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Category</SelectItem>
              {categoryOptions
                .filter((item) => !item.parentId)
                .map((item) => (
                  <SelectItem key={item.id} value={item.name}>
                    {item.name}
                  </SelectItem>
                ))}
              {categoryOptions
                .filter((item) => item.parentId)
                .map((item) => {
                  const parent = categoryOptions.find((row) => row.id === item.parentId);
                  return (
                    <SelectItem key={item.id} value={item.name}>
                      {parent ? `${parent.name} / ${item.name}` : item.name}
                    </SelectItem>
                  );
                })}
            </SelectContent>
          </Select>

          <Select
            value={publication}
            onValueChange={(value) => {
              setPublication(value);
              setPage(1);
            }}
          >
            <SelectTrigger className="h-9 w-full rounded-lg border-[#cfd6d0] bg-white px-3.5 text-[13.5px] font-semibold shadow-none sm:w-[160px]">
              <SelectValue placeholder="Publication" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Publication</SelectItem>
              <SelectItem value="published">Published</SelectItem>
              <SelectItem value="draft">Draft</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={stockStatus}
            onValueChange={(value) => {
              setStockStatus(value);
              setPage(1);
            }}
          >
            <SelectTrigger className="h-9 w-full rounded-lg border-[#cfd6d0] bg-white px-3.5 text-[13.5px] font-semibold shadow-none sm:w-[150px]">
              <SelectValue placeholder="Stock status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Stock status</SelectItem>
              <SelectItem value="available">Available</SelectItem>
              <SelectItem value="low stock">Low stock</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Select
            value={moreFilter}
            onValueChange={(value) => {
              setMoreFilter(value);
              setPage(1);
            }}
          >
            <SelectTrigger className="h-9 w-full gap-2 rounded-lg border-[#cfd6d0] bg-white px-3.5 text-[13.5px] font-semibold shadow-none sm:w-[190px] [&>span]:!flex [&>span]:min-w-0 [&>span]:flex-1 [&>span]:items-center [&>span]:gap-2 [&>span]:!overflow-visible [&>span]:!line-clamp-none">
              <span>
                <Filter className="h-4 w-4 shrink-0" />
                <SelectValue placeholder="More filters" />
              </span>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">More filters</SelectItem>
              <SelectItem value="live-rate price">Live-rate price</SelectItem>
              <SelectItem value="fixed price">Fixed price</SelectItem>
              <SelectItem value="needs attention">Needs attention</SelectItem>
            </SelectContent>
          </Select>

          <div className="relative">
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                setVisibleCols((current) => ({
                  ...current,
                  ship: !current.ship,
                }))
              }
              className="h-9 gap-2 rounded-lg border-[#cfd6d0] bg-white px-3.5 text-[13.5px] font-semibold text-[#1b2320]"
            >
              <Columns3 className="h-4 w-4" />
              Columns
            </Button>
          </div>

          <button
            type="button"
            onClick={resetFilters}
            className="px-1.5 text-[14px] font-bold text-[#0f5a22] underline"
          >
            Reset
          </button>
        </div>
      </Card>

      <div className="relative mt-[18px]">
        {tipOpen && visibleCols.ship ? (
          <div className="absolute -top-2 right-4 z-20 hidden w-[min(100%,420px)] -translate-y-full rounded-[8px] bg-[#1b2320] px-4 py-3 text-[12.5px] leading-[1.45] text-white shadow-lg lg:block">
            <div className="mb-1.5 flex items-start justify-between gap-3">
              <p className="font-bold">Shipping & invoice</p>
              <button
                type="button"
                aria-label="Close tip"
                onClick={() => setTipOpen(false)}
                className="shrink-0 text-[16px] leading-none text-white/70 hover:text-white"
              >
                ×
              </button>
            </div>
            <p>
              Packed weight and box dimensions are for the shipping package (L × W × H), not the
              product&apos;s metal weight.
            </p>
            <p className="mt-1.5">
              HSN / tax classifications must be verified by the admin as per applicable tax laws,
              not invented.
            </p>
          </div>
        ) : null}

        <Card className="overflow-hidden rounded-[10px] border-[#e3e7e0] shadow-[0_1px_4px_rgba(30,50,30,0.06)]">
          <div className="overflow-x-auto">
            <Table className="min-w-[1100px]">
              <TableHeader>
                <TableRow className="border-0 hover:bg-transparent">
                  <TableHead className="h-16 w-11 bg-[#f2f3f0] px-2.5 py-3">
                    <Checkbox
                      checked={allSelected}
                      onCheckedChange={(value) => toggleAll(value === true)}
                      aria-label="Select all"
                      className="ml-1.5 h-5 w-5 rounded border-2 border-[#555] data-[state=checked]:border-[#0f5a22] data-[state=checked]:bg-[#0f5a22]"
                    />
                  </TableHead>
                  <TableHead className="h-16 bg-[#f2f3f0] px-2.5 py-3 text-[15px] font-bold text-[#1b2320]">
                    Product
                  </TableHead>
                  <TableHead className="h-16 bg-[#f2f3f0] px-2.5 py-3 text-[15px] font-bold leading-[1.3] text-[#1b2320]">
                    Product details
                    <br />
                    <small className="text-[12.5px] font-medium text-[#333]">
                      (category · purity · metal wt)
                    </small>
                  </TableHead>
                  {visibleCols.inv ? (
                    <TableHead className="h-16 bg-[#f2f3f0] px-2.5 py-3 text-[15px] font-bold text-[#1b2320]">
                      Inventory
                    </TableHead>
                  ) : null}
                  {visibleCols.price ? (
                    <TableHead className="h-16 bg-[#f2f3f0] px-2.5 py-3 text-[15px] font-bold text-[#1b2320]">
                      Price
                    </TableHead>
                  ) : null}
                  {visibleCols.ship ? (
                    <TableHead className="h-16 bg-[#f2f3f0] px-2.5 py-3 text-[15px] font-bold text-[#1b2320]">
                      <span className="inline-flex items-center gap-1.5">
                        Shipping & invoice
                        <button
                          type="button"
                          aria-label="About shipping and invoice fields"
                          onClick={() => setTipOpen((open) => !open)}
                          className="text-[#5b6660]"
                        >
                          <Info className="h-4 w-4" strokeWidth={1.7} />
                        </button>
                      </span>
                    </TableHead>
                  ) : null}
                  {visibleCols.doc ? (
                    <TableHead className="h-16 bg-[#f2f3f0] px-2.5 py-3 text-[15px] font-bold text-[#1b2320]">
                      Documentation
                    </TableHead>
                  ) : null}
                  <TableHead className="h-16 bg-[#f2f3f0] px-2.5 py-3 text-[15px] font-bold text-[#1b2320]">
                    Status & action
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading && pagedProducts.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="py-10 text-center text-[14px] text-[#46514a]">
                      Loading products…
                    </TableCell>
                  </TableRow>
                ) : null}
                {!loading && pagedProducts.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="py-10 text-center text-[14px] text-[#46514a]">
                      No products match your filters.{" "}
                      <button
                        type="button"
                        onClick={resetFilters}
                        className="font-semibold text-[#0f5a22] underline"
                      >
                        Reset filters
                      </button>
                    </TableCell>
                  </TableRow>
                ) : (
                  pagedProducts.map((product) => (
                    <ProductTableRow
                      key={product.sku}
                      product={product}
                      selected={selected.includes(product.sku)}
                      onToggle={toggleOne}
                      visibleCols={visibleCols}
                    />
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </Card>
      </div>

      <div className="mt-6 flex flex-col gap-3 text-[15px] font-medium text-[#2b332f] sm:flex-row sm:items-center sm:justify-between">
        <span>
          Showing {pageStart}–{pageEnd} of {totalProducts} products
          {selected.length > 0 ? ` · ${selected.length} selected` : ""}
        </span>
        <div className="flex flex-wrap items-center gap-3">
          <Select
            value={String(pageSize)}
            onValueChange={(value) => {
              setPageSize(Number(value));
              setPage(1);
            }}
          >
            <SelectTrigger className="mr-0 h-[34px] w-[124px] rounded-[7px] border-[#cfd6d0] bg-white px-1.5 text-[14px] font-semibold text-[#1b2320] shadow-none sm:mr-[30px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="6">6 per page</SelectItem>
              <SelectItem value="12">12 per page</SelectItem>
              <SelectItem value="25">25 per page</SelectItem>
            </SelectContent>
          </Select>
          <PaginationButton
            aria-label="Previous page"
            disabled={currentPage <= 1}
            onClick={() => setPage((value) => Math.max(1, value - 1))}
          >
            <ChevronLeft className="h-4 w-4" />
          </PaginationButton>
          {Array.from({ length: totalPages }, (_, index) => index + 1)
            .slice(0, 5)
            .map((pageNumber) => (
              <PaginationButton
                key={pageNumber}
                active={pageNumber === currentPage}
                onClick={() => setPage(pageNumber)}
              >
                {pageNumber}
              </PaginationButton>
            ))}
          {totalPages > 5 ? (
            <>
              <span className="px-1.5">···</span>
              <PaginationButton
                active={currentPage === totalPages}
                onClick={() => setPage(totalPages)}
              >
                {totalPages}
              </PaginationButton>
            </>
          ) : null}
          <PaginationButton
            aria-label="Next page"
            disabled={currentPage >= totalPages}
            onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
          >
            <ChevronRight className="h-4 w-4" />
          </PaginationButton>
        </div>
      </div>

      <Card className="mt-7 rounded-[10px] border-[#e3e7e0] p-4 shadow-none sm:p-5">
        <div className="mb-4 flex items-start gap-3">
          <ClipboardList className="mt-0.5 h-6 w-6 shrink-0 text-[#0f5a22]" strokeWidth={1.7} />
          <div>
            <h2 className="text-[20px] font-bold text-[#1b2320]">
              Before publishing or dispatching
            </h2>
            <p className="mt-1 text-[13px] text-[#46514a]">
              Ensure the following are complete for a smooth customer and compliance experience.
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {PRODUCT_CHECKLIST.map((item) => (
            <label
              key={item.id}
              className="flex cursor-pointer items-start gap-3 rounded-lg border border-[#e4e8e5] bg-[#fafbfa] p-3.5"
            >
              <Checkbox
                checked={!!checklist[item.id]}
                onCheckedChange={(value) =>
                  setChecklist((current) => ({ ...current, [item.id]: value === true }))
                }
                className="mt-0.5 h-[18px] w-[18px] rounded border-[#6b7770] data-[state=checked]:border-[#0b5a2a] data-[state=checked]:bg-[#0b5a2a]"
              />
              <span>
                <b className="block text-[13.5px] font-bold text-[#0d1a12]">{item.title}</b>
                <span className="mt-0.5 block text-[12px] text-[#46514a]">{item.detail}</span>
              </span>
            </label>
          ))}
        </div>
      </Card>

      <Card className="mt-4 rounded-[10px] border-[#e3e7e0] p-4 shadow-none sm:p-5">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <TriangleAlert className="mt-0.5 h-6 w-6 shrink-0 text-[#c9791a]" strokeWidth={1.7} />
            <div>
              <h2 className="text-[20px] font-bold text-[#1b2320]">Products needing completion</h2>
              <p className="mt-1 text-[13px] text-[#46514a]">
                Items with missing or incomplete information that require your attention.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={showNeedsAttention}
            className="inline-flex items-center gap-2 whitespace-nowrap text-[13.5px] font-semibold text-[#0f5a22] underline"
          >
            View all ({needingCompletion.length})
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto rounded-lg border border-[#e4e8e5]">
          <Table className="min-w-[720px]">
            <TableHeader>
              <TableRow className="border-0 hover:bg-transparent">
                <TableHead className="bg-[#f1f3f2] px-3.5 py-3 text-[13px] font-bold">
                  Product
                </TableHead>
                <TableHead className="bg-[#f1f3f2] px-3.5 py-3 text-[13px] font-bold">
                  Issue
                </TableHead>
                <TableHead className="bg-[#f1f3f2] px-3.5 py-3 text-[13px] font-bold">
                  Action
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {needingCompletion.map((item) => (
                <TableRow key={item.sku} className="border-[#e4e8e5] hover:bg-transparent">
                  <TableCell className="px-3.5 py-3">
                    <div className="flex items-center gap-3.5">
                      <ProductThumbMark thumb={item.thumb} coverUrl={item.coverUrl} />
                      <div>
                        <b className="block text-[13px] font-bold text-[#0d1a12]">{item.name}</b>
                        <small className="text-[11.5px] text-[#46514a]">SKU: {item.sku}</small>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="px-3.5 py-3">
                    <b
                      className={cn(
                        "inline-flex items-center gap-2 text-[13px] font-bold",
                        item.tone === "bad" ? "text-[#e5322d]" : "text-[#c9791a]",
                      )}
                    >
                      <TriangleAlert className="h-4 w-4" strokeWidth={1.7} />
                      {item.issueTitle}
                    </b>
                    <span className="mt-1 block text-[12px] text-[#46514a]">
                      {item.issueDetail}
                    </span>
                  </TableCell>
                  <TableCell className="px-3.5 py-3">
                    <Link
                      href={
                        item.id
                          ? `/products/wizard/${encodeURIComponent(item.id)}?step=1`
                          : "/products/new"
                      }
                      className="inline-flex items-center gap-2 text-[13.5px] font-semibold text-[#0f5a22]"
                    >
                      Edit product
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Card>

      <footer className="mt-[34px] flex flex-col gap-2 border-t border-[#e3e7e0] px-1 py-3.5 pb-[18px] text-[13px] text-[#3d4642] sm:flex-row sm:items-center sm:justify-between">
        <div>© 2026 Bilva · Admin workspace</div>
        <div className="flex items-center gap-[18px]">
          <Link href="#" className="font-medium text-inherit">
            Help
          </Link>
          <span>·</span>
          <Link href="/privacy" className="font-medium text-inherit">
            Privacy
          </Link>
          <span>·</span>
          <span>Version 1.0</span>
        </div>
      </footer>
    </div>
  );
}

function ProductTableRow({
  product,
  selected,
  onToggle,
  visibleCols,
}: {
  product: ProductRow;
  selected: boolean;
  onToggle: (sku: string, checked: boolean) => void;
  visibleCols: { inv: boolean; price: boolean; ship: boolean; doc: boolean };
}) {
  const low = product.stock <= 5;

  return (
    <TableRow
      className={cn(
        "border-[#eceee9] hover:bg-[#fafbfa]",
        selected && "bg-[#e6f1e0] hover:bg-[#e6f1e0]",
      )}
    >
      <TableCell className="h-[78px] px-2.5 py-2.5">
        <Checkbox
          checked={selected}
          onCheckedChange={(value) => onToggle(product.sku, value === true)}
          aria-label={`Select ${product.name}`}
          className="ml-1.5 h-5 w-5 rounded border-2 border-[#555] data-[state=checked]:border-[#0f5a22] data-[state=checked]:bg-[#0f5a22]"
        />
      </TableCell>
      <TableCell className="h-[78px] px-2.5 py-2.5">
        <div className="flex items-center gap-3.5">
          <ProductThumbMark thumb={product.thumb} coverUrl={product.coverUrl} />
          <div>
            <b className="block text-[14px] font-bold text-[#1b2320]">{product.name}</b>
            <small className="text-[12px] text-[#46514a]">SKU: {product.sku}</small>
          </div>
        </div>
      </TableCell>
      <TableCell className="h-[78px] px-2.5 py-2.5 text-[13.5px] leading-[1.45] text-[#1b2320]">
        {product.category}
        <br />
        {product.detailLine}
        <br />
        {product.metalLine}
      </TableCell>
      {visibleCols.inv ? (
        <TableCell className="h-[78px] px-2.5 py-2.5">
          <span
            className={cn(
              "inline-flex rounded-md px-2.5 py-1 text-[13px] font-semibold",
              low ? "bg-[#fdecd6] text-[#7a4a05]" : "bg-[#e3f1d9] text-[#0b5a14]",
            )}
          >
            {low ? "Low" : "Available"} {product.stock}
          </span>
        </TableCell>
      ) : null}
      {visibleCols.price ? (
        <TableCell className="h-[78px] px-2.5 py-2.5">
          <b className="block text-[15px] font-bold text-[#1b2320]">
            {formatProductPrice(product.price)}
          </b>
          <span
            className={cn(
              "mt-1 inline-flex rounded-md px-2 py-0.5 text-[12px] font-semibold",
              product.priceType === "Fixed"
                ? "bg-[#eef1ef] text-[#46514a]"
                : "bg-[#e3f1d9] text-[#0b5a14]",
            )}
          >
            {product.priceType}
          </span>
        </TableCell>
      ) : null}
      {visibleCols.ship ? (
        <TableCell className="h-[78px] px-2.5 py-2.5 text-[13px] leading-[1.45] text-[#1b2320]">
          Pack wt: {product.packWeight}g
          <br />
          Box: {product.box}
          <br />
          HSN:{" "}
          {product.hsn === "Missing" ? (
            <span className="inline-flex items-center gap-1 font-semibold text-[#e5322d]">
              Missing
              <CircleAlert className="h-3.5 w-3.5" strokeWidth={1.7} />
            </span>
          ) : (
            product.hsn
          )}
        </TableCell>
      ) : null}
      {visibleCols.doc ? (
        <TableCell className="h-[78px] px-2.5 py-2.5">
          {product.documentation === "Ready" ? (
            <span className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[#0f7a36]">
              <BadgeCheck className="h-4 w-4 fill-[#0f7a36] text-white" />
              Ready
            </span>
          ) : (
            <div className="inline-flex items-start gap-1.5 text-[13px] font-semibold text-[#c9791a]">
              <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.7} />
              <span>
                Needs
                <br />
                certificate
              </span>
            </div>
          )}
        </TableCell>
      ) : null}
      <TableCell className="h-[78px] px-2.5 py-2.5">
        <div className="flex flex-col items-start gap-2">
          <span
            className={cn(
              "rounded-md px-2.5 py-1 text-[12.5px] font-semibold",
              product.status === "Published"
                ? "bg-[#e3f1d9] text-[#0b5a14]"
                : "bg-[#eef1ef] text-[#46514a]",
            )}
          >
            {product.status}
          </span>
          <Link
            href={
              product.id
                ? `/products/wizard/${encodeURIComponent(product.id)}?step=1`
                : "/products/new"
            }
            className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[#0f5a22]"
          >
            Edit
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </TableCell>
    </TableRow>
  );
}

function PaginationButton({
  children,
  active = false,
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return (
    <button
      type="button"
      className={cn(
        "grid h-[34px] min-w-[34px] place-items-center rounded-[7px] border border-[#cfd6d0] bg-white px-1.5 text-[14px] font-semibold text-[#1b2320] disabled:cursor-not-allowed disabled:opacity-40",
        active && "border-[#0f5a22] bg-[#0f5a22] font-bold text-white",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export default ProductsPage;
