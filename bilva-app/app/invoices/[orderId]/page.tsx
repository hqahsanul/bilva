import type { Metadata } from "next";
import InvoicePrintRoute from "@/routes/invoice-print";

export const metadata: Metadata = {
  title: "Invoice | Sri Bilva Jewels",
  description: "Printable tax invoice with a sample IRN.",
};

export default async function Page({ params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  return <InvoicePrintRoute orderId={orderId} />;
}
