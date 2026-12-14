import { notFound } from "next/navigation";
import { BilvaNavbar } from "@/components/bilva/bilva-navbar";
import { BilvaFooter } from "@/components/bilva/bilva-footer";
import { fetchCatalogProducts } from "@/lib/bilva-landing-content";
import { ProductPurchase } from "@/components/bilva/product-purchase";

export default async function Product({ params }: { params: Promise<{ sku: string }> }) {
  const { sku } = await params;
  const rows = await fetchCatalogProducts([sku]);
  if (!rows) throw Error("Catalog temporarily unavailable");
  const product = rows[0];
  if (!product || product.sku !== sku) notFound();
  return (
    <main className="bilva-page">
      <BilvaNavbar />
      <ProductPurchase product={product} />
      <BilvaFooter />
    </main>
  );
}
