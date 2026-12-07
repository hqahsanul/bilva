import { Schema, model, type InferSchemaType, type Types } from "mongoose";
import { pubIdField } from "../db/schema.js";

const BilwaCustomerSchema = new Schema(
  {
    pub_id: pubIdField("cust"),
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true, index: true },
    email: { type: String, trim: true, lowercase: true, sparse: true, unique: true },
    verified: { type: Boolean, default: false },
  },
  { timestamps: true, collection: "bilwa_customers" },
);

export type BilwaCustomer = InferSchemaType<typeof BilwaCustomerSchema> & {
  _id: Types.ObjectId;
  pub_id: string;
};
export const BilwaCustomerModel = model<BilwaCustomer>("BilwaCustomer", BilwaCustomerSchema);
