import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

const OrganizationSchema = new Schema(
  {
    pub_id: pubIdField("org"),
    name: { type: String, required: true, trim: true, maxlength: 200 },
    slug: { type: String, required: true, trim: true, lowercase: true, unique: true, index: true },
    ownerUserId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    logoUrl: String,
    /** Default language code (e.g. "en", "hi", "es"). */
    defaultLanguage: { type: String, default: "en", maxlength: 10 },
    /** Default currency code (e.g. "USD", "INR", "EUR"). */
    defaultCurrency: { type: String, default: "USD", maxlength: 3 },
    /** SSO configuration */
    sso: {
      enabled: { type: Boolean, default: false },
      provider: { type: String, enum: ["saml", "oidc"], default: "saml" },
      issuerUrl: String,
      ssoUrl: String,
      certificate: String,
      /** For OIDC */
      clientId: String,
      clientSecret: String,
    },
    /** Supported languages for multi-language. */
    supportedLanguages: { type: [String], default: ["en"] },
    /** Supported currencies for multi-currency. */
    supportedCurrencies: { type: [String], default: ["USD"] },
  },
  { timestamps: true },
);

export type Organization = InferSchemaType<typeof OrganizationSchema> & { _id: Types.ObjectId; pub_id: string };
export const OrganizationModel = model<Organization>("Organization", OrganizationSchema);
