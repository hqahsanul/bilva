"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  ArrowRight,
  BadgeCheck,
  Check,
  CircleAlert,
  Home,
  Info,
  Mail,
  Minus,
  Phone,
  Plus,
  Search,
  Trash2,
  User,
} from "lucide-react";
import {
  CREATE_ORDER_INSURANCE,
  CREATE_ORDER_PACKAGING,
  CREATE_ORDER_STEPS,
  formatInr,
  type CreateOrderCustomer,
  type CreateOrderProduct,
} from "@/components/dashboard/create-order-data";
import { quoteStoreOrder, createOrder, listCustomers, listProducts } from "@/lib/crm-api";
import type { ProductRow } from "@/components/dashboard/products-data";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

function CoinThumb({ tone }: { tone: "gold" | "silver" }) {
  return (
    <div className="grid h-14 w-14 shrink-0 place-items-center rounded-md border border-[#e4e8e5] bg-[#f3f5f4]">
      <div
        className={cn(
          "grid h-11 w-11 place-items-center rounded-full text-[20px] font-bold shadow-[inset_0_0_0_3px]",
          tone === "gold"
            ? "bg-[radial-gradient(circle_at_35%_30%,#fbe28a,#d19a1c_60%,#a9740d)] text-[#8a5a08] shadow-[#e9c04e]"
            : "bg-[radial-gradient(circle_at_35%_30%,#f4f4f4,#bfc1c3_60%,#8f9295)] text-[#6f7377] shadow-[#d6d8d9]",
        )}
      >
        ॐ
      </div>
    </div>
  );
}

function productToLine(row: ProductRow): CreateOrderProduct {
  return {
    id: row.sku,
    name: row.name,
    sku: row.sku,
    tag: row.category,
    tagTone: row.category.toLowerCase().includes("silver") ? "silver" : "gold",
    weight: row.metalLine.replace(/^Metal wt:\s*/i, "") || "—",
    purity: row.detailLine,
    unitPrice: row.price,
    quantity: 1,
  };
}

export function CreateOrderPage() {
  const router = useRouter();
  const [customerQuery, setCustomerQuery] = useState("");
  const [productQuery, setProductQuery] = useState("");
  const [customerHits, setCustomerHits] = useState<CreateOrderCustomer[]>([]);
  const [productHits, setProductHits] = useState<ProductRow[]>([]);
  const [contactPhone, setContactPhone] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [customer, setCustomer] = useState<CreateOrderCustomer>({
    id: "",
    name: "",
    phone: "",
    email: "",
    verified: false,
  });
  const [products, setProducts] = useState<CreateOrderProduct[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [shippingAddress, setShippingAddress] = useState("");
  const [pin, setPin] = useState("");
  const [key, setKey] = useState("");
  const [draftId, setDraftId] = useState("");
  useEffect(() => {
    const token = localStorage.getItem("bilva_access_token");
    if (!token) return;
    const id =
      "bilva-store-draft:" +
      JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).sub;
    setDraftId(id);
    const raw = sessionStorage.getItem(id);
    if (!raw) return;
    try {
      const d = JSON.parse(raw);
      setCustomer(d.customer);
      setContactPhone(d.contactPhone);
      setContactEmail(d.contactEmail);
      setProducts(d.products);
      setShippingAddress(d.shippingAddress);
      setPin(d.pin);
    } catch {
      sessionStorage.removeItem(id);
    }
  }, []);
  useEffect(
    () => setKey(Array.from(crypto.getRandomValues(new Uint32Array(4))).join("-")),
    [customer, contactPhone, contactEmail, products, shippingAddress, pin],
  );

  const itemCount = products.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = useMemo(
    () => products.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
    [products],
  );
  const total = subtotal + CREATE_ORDER_PACKAGING + CREATE_ORDER_INSURANCE;

  function updateQuantity(id: string, delta: number) {
    setProducts((current) =>
      current
        .map((item) =>
          item.id === id ? { ...item, quantity: Math.max(0, item.quantity + delta) } : item,
        )
        .filter((item) => item.quantity > 0),
    );
  }

  function removeProduct(id: string) {
    setProducts((current) => current.filter((item) => item.id !== id));
  }

  function clearCustomer() {
    setCustomer({
      id: "",
      name: "",
      phone: "",
      email: "",
      verified: false,
    });
    setContactPhone("");
    setContactEmail("");
  }

  useEffect(() => {
    if (customerQuery.trim().length < 3) {
      setCustomerHits([]);
      return;
    }
    const handle = window.setTimeout(() => {
      void listCustomers({ q: customerQuery.trim(), perPage: 5 })
        .then((res) =>
          setCustomerHits(
            res.items.map((c) => ({
              id: c.id,
              name: c.name,
              phone: c.phone,
              email: c.email ?? "",
              verified: c.verified ?? false,
            })),
          ),
        )
        .catch(() => setCustomerHits([]));
    }, 300);
    return () => window.clearTimeout(handle);
  }, [customerQuery]);

  useEffect(() => {
    if (productQuery.trim().length < 2) {
      setProductHits([]);
      return;
    }
    const handle = window.setTimeout(() => {
      void listProducts({ q: productQuery.trim(), perPage: 8, status: "Published" })
        .then((res) => setProductHits(res.items))
        .catch(() => setProductHits([]));
    }, 300);
    return () => window.clearTimeout(handle);
  }, [productQuery]);

  function selectCustomer(hit: CreateOrderCustomer) {
    setCustomer(hit);
    setContactPhone(hit.phone);
    setContactEmail(hit.email);
    setCustomerHits([]);
    setCustomerQuery("");
  }

  function addProductFromCatalog(row: ProductRow) {
    setProducts((current) => {
      const existing = current.find((item) => item.sku === row.sku);
      if (existing) {
        return current.map((item) =>
          item.sku === row.sku ? { ...item, quantity: item.quantity + 1 } : item,
        );
      }
      return [...current, productToLine(row)];
    });
    setProductHits([]);
    setProductQuery("");
  }

  async function submitOrder() {
    if (!customer.id && !customer.name.trim()) {
      toast.error("Select or add a customer");
      return;
    }
    if (!contactPhone.trim()) {
      toast.error("Order contact number is required");
      return;
    }
    if (products.length === 0) {
      toast.error("Add at least one product");
      return;
    }
    setSubmitting(true);
    try {
      if (!/^[1-9]\d{5}$/.test(pin) || shippingAddress.trim().length < 5)
        throw new Error("Enter the full shipping address and a six-digit PIN.");
      const quote = await quoteStoreOrder(products.map((p) => ({ sku: p.sku, qty: p.quantity })));
      if (
        products.some((p) => quote.lines.find((l) => l.sku === p.sku)?.unitPrice !== p.unitPrice)
      ) {
        setProducts(
          products.map((p) => ({
            ...p,
            unitPrice: quote.lines.find((l) => l.sku === p.sku)?.unitPrice ?? p.unitPrice,
          })),
        );
        toast.info("Prices changed. Review the updated order total and submit again.");
        return;
      }
      const created = await createOrder({
        requestKey: key,
        expectedTotal: total,
        recipient: { name: customer.name, phone: contactPhone.trim(), email: contactEmail.trim() },
        customerId: customer.id || undefined,
        customer: customer.id
          ? undefined
          : {
              name: customer.name || "Customer",
              phone: contactPhone.trim(),
              email: contactEmail.trim() || undefined,
              verified: customer.verified,
            },
        items: products.map((p) => ({ sku: p.sku, qty: p.quantity })),
        channel: "Store",
        shippingAddress: shippingAddress.trim() || "Address pending",
        pin,
        paymentStatus: "Pending",
        packaging: CREATE_ORDER_PACKAGING,
        insurance: CREATE_ORDER_INSURANCE,
      });
      sessionStorage.removeItem(draftId);
      toast.success(`Order ${created.id} created`);
      router.push(`/orders/${created.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Create order failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-w-0 flex-col px-3.5 pb-0 pt-4 sm:px-5">
      <div className="mb-2 flex items-center gap-2 text-[12px] font-medium text-[#46514a]">
        <Home className="h-3.5 w-3.5" strokeWidth={1.7} />
        <span>›</span>
        <Link href="/orders" className="text-[#0f7a36] underline">
          Orders
        </Link>
        <span>/</span>
        <span className="text-[#0d1a12]">Create order</span>
      </div>

      <h1 className="flex flex-wrap items-center gap-3.5 text-[28px] font-extrabold leading-[1.15] tracking-[-0.02em] text-[#0d1a12] sm:text-[32px]">
        Create order
        <span className="rounded-[5px] bg-[#e1f2dc] px-2.5 py-0.5 text-[11px] font-semibold text-[#0b5a2a]">
          LIVE
        </span>
      </h1>
      <p className="mt-2 text-[14px] font-medium text-[#3c4640]">
        Create an order on behalf of a customer.
      </p>

      <div className="mt-6 grid grid-cols-1 border-b-[3px] border-[#e3e7e4] md:grid-cols-3">
        {CREATE_ORDER_STEPS.map((step, index) => {
          const active = step.id === 1;
          return (
            <div
              key={step.id}
              className={cn(
                "relative flex items-center gap-3 pb-3.5 text-[14.5px] text-[#46514a]",
                index === 1 && "md:pl-[60px]",
                index === 2 && "md:pl-[90px]",
                active && "font-bold text-[#0d1a12]",
              )}
            >
              <span
                className={cn(
                  "grid h-8 w-8 place-items-center rounded-full border-[1.5px] border-[#cfd6d2] bg-[#eef1ef] text-[14px]",
                  active && "border-[#0b5a2a] bg-[#0b5a2a] text-white",
                )}
              >
                {step.id}
              </span>
              {step.label}
              {active ? (
                <span className="absolute inset-x-0 -bottom-[3px] h-[3px] bg-[#0b5a2a]" />
              ) : null}
            </div>
          );
        })}
      </div>

      <div className="mt-5 grid grid-cols-1 items-start gap-2.5 xl:grid-cols-[minmax(0,1fr)_274px]">
        <div className="min-w-0 space-y-2.5">
          <Card className="rounded-[10px] border-[#e4e8e5] p-3.5 shadow-none sm:p-4">
            <h2 className="text-[21px] font-bold tracking-[-0.01em] text-[#0d1a12]">Customer</h2>
            <p className="mt-1.5 text-[13px] text-[#46514a]">
              Search for an existing customer by phone or email, or add a new customer.
            </p>

            <label className="mt-[22px] mb-1.5 block text-[12.5px] font-bold text-[#0d1a12]">
              Search existing customer
            </label>
            <div className="flex flex-col gap-3.5 sm:flex-row sm:items-center">
              <div className="flex h-10 min-w-0 flex-1 items-center gap-2.5 rounded-md border border-[#cfd6d2] bg-white px-3 text-[#5b6660]">
                <Search className="h-[18px] w-[18px] shrink-0 text-[#0d1a12]" strokeWidth={1.7} />
                <Input
                  value={customerQuery}
                  onChange={(event) => setCustomerQuery(event.target.value)}
                  placeholder="Enter phone number or email (e.g., +91 98201 45678)"
                  className="h-auto border-0 bg-transparent p-0 text-[13px] shadow-none placeholder:text-[#5b6660] focus-visible:ring-0"
                />
              </div>
              <span className="text-[13px] font-medium text-[#0d1a12]">or</span>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setCustomer({
                    id: "",
                    name: "",
                    phone: contactPhone,
                    email: contactEmail,
                    verified: false,
                  });
                }}
                className="h-[38px] gap-2 rounded-md border-[1.5px] border-[#0b5a2a] bg-white px-3 text-[13px] font-semibold text-[#0b5a2a]"
              >
                <Plus className="h-4 w-4" strokeWidth={2} />
                Add new customer
              </Button>
            </div>

            {customerHits.length > 0 ? (
              <ul className="mt-2 space-y-1 rounded-md border border-[#e4e8e5] bg-white p-2">
                {customerHits.map((hit) => (
                  <li key={hit.id}>
                    <button
                      type="button"
                      onClick={() => selectCustomer(hit)}
                      className="w-full rounded px-2 py-1.5 text-left text-[13px] hover:bg-[#e1f2dc]"
                    >
                      <b>{hit.name}</b> · {hit.phone}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}

            {customer.id || customer.name ? (
              <div className="mt-4 flex flex-col gap-3.5 rounded-lg bg-[#e1f2dc] px-3.5 py-3 sm:flex-row sm:items-center">
                <div className="grid h-[46px] w-[46px] shrink-0 place-items-center rounded-full bg-[#cde8c6] text-[#0b5a2a]">
                  <User className="h-[26px] w-[26px]" strokeWidth={2.2} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-3 text-[15px] font-bold text-[#0d1a12]">
                    {customer.name}
                    {customer.verified ? (
                      <span className="inline-flex items-center gap-1 text-[12px] font-medium text-[#0b5a2a]">
                        <BadgeCheck className="h-[15px] w-[15px] fill-[#0f7a36] text-white" />
                        Verified contact
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[12px] text-[#0d1a12]">
                    <span className="inline-flex items-center gap-2">
                      <Phone className="h-3.5 w-3.5" strokeWidth={1.7} />
                      {customer.phone}
                    </span>
                    <span className="hidden h-3 w-px bg-[#9aa59f] sm:inline-block" />
                    <span className="inline-flex items-center gap-2">
                      <Mail className="h-3.5 w-3.5" strokeWidth={1.7} />
                      {customer.email}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={clearCustomer}
                  className="rounded-md border border-[#cfd6d2] bg-white px-3.5 py-2 text-[12.5px] font-medium text-[#0d1a12]"
                >
                  Change
                </button>
              </div>
            ) : (
              <div className="mt-4 rounded-lg border border-dashed border-[#cfd6d2] bg-[#f8f9f8] px-4 py-5 text-center">
                <p className="text-[13px] text-[#46514a]">
                  Search by phone or email to attach a customer.
                </p>
              </div>
            )}

            <div className="mt-4 grid grid-cols-1 gap-[18px] sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-[12.5px] font-bold text-[#0d1a12]">
                  Order contact number <span className="text-[#e5322d]">*</span>
                </label>
                <div className="flex h-10 items-center justify-between gap-2.5 rounded-md border border-[#cfd6d2] bg-white px-3">
                  <Input
                    value={contactPhone}
                    onChange={(event) => setContactPhone(event.target.value)}
                    className="h-auto border-0 bg-transparent p-0 text-[13.5px] shadow-none focus-visible:ring-0"
                  />
                  {contactPhone.trim() ? (
                    <Check
                      className="h-[18px] w-[18px] shrink-0 text-[#0f7a36]"
                      strokeWidth={2.2}
                    />
                  ) : null}
                </div>
              </div>
              <div>
                <label className="mb-1.5 block text-[12.5px] font-bold text-[#0d1a12]">
                  Order contact email
                </label>
                <div className="flex h-10 items-center justify-between gap-2.5 rounded-md border border-[#cfd6d2] bg-white px-3">
                  <Input
                    value={contactEmail}
                    onChange={(event) => setContactEmail(event.target.value)}
                    className="h-auto border-0 bg-transparent p-0 text-[13.5px] shadow-none focus-visible:ring-0"
                  />
                  {contactEmail.trim() ? (
                    <Check
                      className="h-[18px] w-[18px] shrink-0 text-[#0f7a36]"
                      strokeWidth={2.2}
                    />
                  ) : null}
                </div>
              </div>
            </div>
          </Card>

          <Card className="rounded-[10px] border-[#e4e8e5] p-3.5 shadow-none sm:p-4">
            <h2 className="text-[21px] font-bold tracking-[-0.01em] text-[#0d1a12]">Products</h2>
            <p className="mt-1.5 text-[13px] text-[#46514a]">
              Search and add products (gold/silver coins or bars, rudraksha, loose gemstones,
              coloured stones, gifting).
            </p>
            <label className="mt-[22px] mb-1.5 block text-[12.5px] font-bold text-[#0d1a12]">
              Search product by name or SKU
            </label>
            <div className="flex h-10 items-center gap-2.5 rounded-md border border-[#cfd6d2] bg-white px-3 text-[#5b6660]">
              <Search className="h-[18px] w-[18px] shrink-0 text-[#0d1a12]" strokeWidth={1.7} />
              <Input
                value={productQuery}
                onChange={(event) => setProductQuery(event.target.value)}
                placeholder="Search product (e.g., Gold Lakshmi coin, BLW-GC-005)"
                className="h-auto border-0 bg-transparent p-0 text-[13px] shadow-none placeholder:text-[#5b6660] focus-visible:ring-0"
              />
            </div>
            {productHits.length > 0 ? (
              <ul className="mt-2 space-y-1 rounded-md border border-[#e4e8e5] bg-white p-2">
                {productHits.map((row) => (
                  <li key={row.sku}>
                    <button
                      type="button"
                      onClick={() => addProductFromCatalog(row)}
                      className="flex w-full items-center justify-between rounded px-2 py-1.5 text-left text-[13px] hover:bg-[#e1f2dc]"
                    >
                      <span>
                        <b>{row.name}</b> · {row.sku}
                      </span>
                      <Plus className="h-4 w-4 text-[#0b5a2a]" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            <label className="mt-4 mb-1.5 block text-[12.5px] font-bold text-[#0d1a12]">
              Recipient
            </label>
            <Input
              placeholder="Full name"
              value={customer.name}
              onChange={(e) => setCustomer({ ...customer, name: e.target.value })}
            />
            <label className="mt-3 block">Postal PIN</label>
            <Input
              inputMode="numeric"
              value={pin}
              maxLength={6}
              onChange={(e) => setPin(e.target.value)}
            />
            <label className="mt-3 block">Shipping address</label>
            <Input
              value={shippingAddress}
              onChange={(event) => setShippingAddress(event.target.value)}
              className="h-10 border-[#cfd6d2] text-[13px]"
            />
          </Card>
        </div>

        <Card className="rounded-[10px] border-[#e4e8e5] p-3.5 shadow-none sm:p-4 xl:sticky xl:top-4">
          <h2 className="flex flex-wrap items-center gap-2.5 text-[20px] font-bold text-[#0d1a12]">
            Order estimate
            <span className="rounded-[5px] bg-[#e1f2dc] px-2 py-0.5 text-[10.5px] font-semibold text-[#0b5a2a]">
              LIVE
            </span>
          </h2>
          <p className="mt-1 mb-2 text-[12.5px] text-[#46514a]">
            Indicative summary for this order.
          </p>

          <div className="mt-1.5 flex items-center justify-between border-b border-[#e4e8e5] py-3.5 text-[13px]">
            <span>
              Subtotal ({itemCount} {itemCount === 1 ? "item" : "items"})
            </span>
            <b className="text-[14px] font-bold">{formatInr(subtotal)}</b>
          </div>
          <div className="flex items-center justify-between border-b border-[#e4e8e5] py-3.5 text-[13px]">
            <span className="inline-flex items-center gap-1.5">
              Packaging
              <Info className="h-[15px] w-[15px] text-[#5b6660]" strokeWidth={1.6} />
            </span>
            <b className="text-[14px] font-bold">{formatInr(CREATE_ORDER_PACKAGING)}</b>
          </div>
          <div className="flex items-start justify-between py-3.5 text-[13px]">
            <span>
              <span className="inline-flex items-center gap-1.5">
                Delivery insurance
                <Info className="h-[15px] w-[15px] text-[#5b6660]" strokeWidth={1.6} />
              </span>
              <small className="mt-0.5 block text-[11px] text-[#5b6660]">Covered by Bilva</small>
            </span>
            <b className="text-[14px] font-bold text-[#0f7a36]">
              {formatInr(CREATE_ORDER_INSURANCE)}
            </b>
          </div>

          <div className="mt-1.5 flex items-center justify-between rounded-md bg-[#e1f2dc] px-2.5 py-3 font-bold text-[#0d1a12]">
            <span>Indicative total</span>
            <b className="text-[18px] font-bold">{formatInr(total)}</b>
          </div>

          <div className="mt-3 flex gap-2.5 rounded-md bg-[#fdecd6] p-3 text-[12.5px] leading-[1.45] text-[#0d1a12]">
            <CircleAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#c9791a]" strokeWidth={1.6} />
            <span>Gold prices are indicative until validated and locked during review.</span>
          </div>
        </Card>
      </div>

      <Card className="mt-[22px] overflow-hidden rounded-[10px] border-[#e4e8e5] shadow-none">
        <div className="overflow-x-auto">
          <Table className="min-w-[720px]">
            <TableHeader>
              <TableRow className="border-0 hover:bg-transparent">
                <TableHead className="h-auto bg-[#f1f3f2] px-3.5 py-3.5 text-left text-[12.5px] font-bold text-[#0d1a12]">
                  Product
                </TableHead>
                <TableHead className="h-auto bg-[#f1f3f2] px-2 py-3.5 text-center text-[12.5px] font-bold text-[#0d1a12]">
                  Weight
                </TableHead>
                <TableHead className="h-auto bg-[#f1f3f2] px-2 py-3.5 text-center text-[12.5px] font-bold text-[#0d1a12]">
                  Purity
                </TableHead>
                <TableHead className="h-auto bg-[#f1f3f2] px-2 py-3.5 text-center text-[12.5px] font-bold leading-[1.25] text-[#0d1a12]">
                  Unit price
                </TableHead>
                <TableHead className="h-auto bg-[#f1f3f2] px-2 py-3.5 text-center text-[12.5px] font-bold text-[#0d1a12]">
                  Quantity
                </TableHead>
                <TableHead className="h-auto bg-[#f1f3f2] px-2 py-3.5 text-center text-[12.5px] font-bold leading-[1.25] text-[#0d1a12]">
                  Amount
                </TableHead>
                <TableHead className="h-auto w-10 bg-[#f1f3f2] px-2 py-3.5" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {products.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-[13px] text-[#46514a]">
                    No products added yet.
                  </TableCell>
                </TableRow>
              ) : (
                products.map((item) => (
                  <TableRow key={item.id} className="border-[#e4e8e5] hover:bg-transparent">
                    <TableCell className="px-3.5 py-3">
                      <div className="flex items-center gap-3.5">
                        <CoinThumb tone={item.tagTone} />
                        <div>
                          <b className="block text-[13px] font-bold text-[#0d1a12]">{item.name}</b>
                          <small className="mt-0.5 block text-[11.5px] text-[#46514a]">
                            SKU: {item.sku}
                          </small>
                          <span
                            className={cn(
                              "mt-1.5 inline-block rounded-[5px] px-2.5 py-0.5 text-[11.5px]",
                              item.tagTone === "gold" ? "bg-[#fbeccb]" : "bg-[#e6e8e7]",
                            )}
                          >
                            {item.tag}
                          </span>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="px-2 py-3 text-center text-[13px]">
                      {item.weight}
                    </TableCell>
                    <TableCell className="whitespace-pre-line px-2 py-3 text-center text-[13px] leading-[1.25]">
                      {item.purity}
                    </TableCell>
                    <TableCell className="px-2 py-3 text-center text-[13px]">
                      {formatInr(item.unitPrice)}
                    </TableCell>
                    <TableCell className="px-2 py-3 text-center">
                      <div className="inline-flex h-[34px] items-center rounded-md border border-[#cfd6d2]">
                        <button
                          type="button"
                          aria-label={`Decrease ${item.name}`}
                          onClick={() => updateQuantity(item.id, -1)}
                          className="grid h-full w-[34px] place-items-center border-r border-[#cfd6d2] text-[#0d1a12]"
                        >
                          <Minus className="h-3.5 w-3.5" strokeWidth={2} />
                        </button>
                        <span className="w-9 text-center text-[13px]">{item.quantity}</span>
                        <button
                          type="button"
                          aria-label={`Increase ${item.name}`}
                          onClick={() => updateQuantity(item.id, 1)}
                          className="grid h-full w-[34px] place-items-center border-l border-[#cfd6d2] text-[#0d1a12]"
                        >
                          <Plus className="h-3.5 w-3.5" strokeWidth={2} />
                        </button>
                      </div>
                    </TableCell>
                    <TableCell className="px-2 py-3 text-center text-[13px] font-semibold">
                      {formatInr(item.unitPrice * item.quantity)}
                    </TableCell>
                    <TableCell className="px-2 py-3 text-center">
                      <button
                        type="button"
                        aria-label={`Remove ${item.name}`}
                        onClick={() => removeProduct(item.id)}
                        className="text-[#0d1a12]"
                      >
                        <Trash2 className="h-[21px] w-[21px]" strokeWidth={1.6} />
                      </button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </Card>

      <div className="mt-[18px]">
        <Button
          type="button"
          variant="outline"
          onClick={() => setProductQuery("coin")}
          className="h-[38px] gap-2 rounded-md border-[1.5px] border-[#0b5a2a] bg-white px-3 text-[14px] font-semibold text-[#0b5a2a]"
        >
          <Plus className="h-[17px] w-[17px]" strokeWidth={2} />
          Add product
        </Button>
      </div>

      <hr className="my-[26px] border-[#e4e8e5]" />

      <div className="flex flex-wrap items-center justify-end gap-3.5">
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            sessionStorage.removeItem(draftId);
            router.push("/orders");
          }}
          className="h-[42px] rounded-md border-[1.5px] border-[#cfd6d2] bg-white px-4 text-[14px] font-semibold text-[#0d1a12] shadow-[0_1px_2px_rgba(0,0,0,0.08)]"
        >
          Cancel
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            sessionStorage.setItem(
              draftId,
              JSON.stringify({
                customer,
                contactPhone,
                contactEmail,
                products,
                shippingAddress,
                pin,
              }),
            );
            toast.success("Draft saved for this tab");
          }}
        >
          Save draft
        </Button>
        <Button
          type="button"
          disabled={submitting}
          onClick={() => void submitOrder()}
          className="h-[42px] gap-2.5 rounded-md bg-[#0b5a2a] px-4 text-[14px] font-semibold text-white hover:bg-[#06441f]"
        >
          {submitting ? "Creating…" : "Create order"}
          <ArrowRight className="h-5 w-5" strokeWidth={2} />
        </Button>
      </div>

      <div className="mt-[22px] flex items-center gap-3.5 rounded-md bg-[#e1f2dc] px-5 py-4 text-[14px] font-semibold text-[#0d1a12]">
        <Info className="h-[26px] w-[26px] shrink-0 text-[#0b5a2a]" strokeWidth={1.6} />
        Customer will not be charged until payment is confirmed.
      </div>

      <footer className="mt-[26px] flex flex-col gap-2 border-t border-[#e4e8e5] px-0.5 py-3.5 pb-4 text-[11.5px] text-[#3c4640] sm:flex-row sm:items-center sm:justify-between">
        <div>© 2026 Bilva · Admin workspace</div>
        <div className="flex items-center gap-4">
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

export default CreateOrderPage;
