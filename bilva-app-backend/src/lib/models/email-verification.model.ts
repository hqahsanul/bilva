import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

const EmailVerificationSchema = new Schema(
  {
    pub_id: pubIdField("evf"),
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    purpose: {
      type: String,
      enum: ["linkme_login", "signup_verify", "password_reset", "admin_login", "shopper_login"],
      required: true,
    },
    codeHash: { type: String, required: true },
    storeSlug: { type: String, trim: true, maxlength: 80 },
    attempts: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true },
);

EmailVerificationSchema.index({ email: 1, purpose: 1 }, { unique: true });
EmailVerificationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export type EmailVerification = InferSchemaType<typeof EmailVerificationSchema> & {
  _id: Types.ObjectId;
  pub_id: string;
};
export const EmailVerificationModel = model<EmailVerification>("EmailVerification", EmailVerificationSchema);
