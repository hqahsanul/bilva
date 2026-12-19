import { BilvaCustomerModel, BilvaInvoiceModel, BilvaOrderModel } from "../models/index.js";
import { awardPurchasePoints } from "./static-commerce.js";
import { roundMoney } from "./product-pricing.js";

type PayableOrder = {
  orderId: string;
  customerId: unknown;
  totalAmount: number;
};

/** Prices on the order are GST-inclusive. Split 3% GST into CGST and SGST. */
export async function issueInvoice(order: PayableOrder) {
  const existing = await BilvaInvoiceModel.findOne({ orderId: order.orderId });
  if (existing) {
    if (existing.status !== "Issued") {
      existing.status = "Issued";
      await existing.save();
    }
    return existing;
  }
  const customer = await BilvaCustomerModel.findById(order.customerId).select("name").lean();
  const gstAmount = roundMoney(order.totalAmount - order.totalAmount / 1.03);
  const taxableValue = roundMoney(order.totalAmount - gstAmount);
  const half = roundMoney(gstAmount / 2);
  const created = await BilvaInvoiceModel.create({
    invoiceNumber: "INV-" + order.orderId,
    orderId: order.orderId,
    customerName: customer?.name || "Customer",
    taxableValue,
    gstAmount,
    cgst: half,
    sgst: roundMoney(gstAmount - half),
    total: order.totalAmount,
    status: "Issued",
    issuedAt: new Date(),
  });
  await awardPurchasePoints(order.customerId, order.totalAmount);
  return created;
}

export async function voidInvoice(orderId: string) {
  await BilvaInvoiceModel.updateOne({ orderId }, { $set: { status: "Void" } });
}

export async function invoicesForCustomer(customerId: unknown) {
  const orders = await BilvaOrderModel.find({ customerId }).select("orderId").lean();
  const ids = orders.map((order) => order.orderId);
  if (!ids.length) return [];
  return BilvaInvoiceModel.find({ orderId: { $in: ids } }).sort({ issuedAt: -1 }).lean();
}
