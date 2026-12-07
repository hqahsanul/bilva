import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

const StoreLeadSchema = new Schema(
  {
    pub_id: pubIdField("lead"),
    storeId: { type: Schema.Types.ObjectId, ref: 'StorePage', required: true, index: true },
    ownerUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, trim: true, maxlength: 160 },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 200 },
    phone: { type: String, trim: true, maxlength: 60 },
    source: { type: String, default: "store" },
  },
  { timestamps: true},
);

StoreLeadSchema.index({ storeId: 1, createdAt: -1 });
StoreLeadSchema.index({ storeId: 1, email: 1 }, { unique: true });

export type StoreLead = InferSchemaType<typeof StoreLeadSchema> & { _id: Types.ObjectId; pub_id: string };
export const StoreLeadModel = model<StoreLead>("StoreLead", StoreLeadSchema);
