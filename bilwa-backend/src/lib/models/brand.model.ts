import { Schema, model, type InferSchemaType } from "mongoose";
import { attachMediaKeyPreSave } from "../storage/mediaKey.js";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

const BrandSchema = new Schema(
  {
    pub_id: pubIdField("brd"),
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    /** Set when account is provisioned by admin for a partner agency. */
    agencyId: { type: Schema.Types.ObjectId, ref: 'Agency', index: true, sparse: true },
    name: { type: String, required: true, trim: true },
    verified: { type: Boolean, default: false },
    tagline: String,
    city: String,
    country: String,
    website: String,
    contactEmail: String,
    /** S3 object key for brand logo. */
    logoUrl: String,
    focusTags: { type: [String], default: [] },
    stats: {
      activeCampaigns: { type: Number, default: 0 },
      creatorNetwork: { type: Number, default: 0 },
      spendUSD: { type: Number, default: 0 },
      avgEngagement: { type: Number, default: 0 },
    },
    /** Up to 5 social-listening watches (topic / keywords / competitors). */
    listeningTracks: {
      type: [
        new Schema(
          {
            id: { type: String, required: true },
            label: { type: String, required: true, maxlength: 80 },
            topic: { type: String, maxlength: 120 },
            keywords: { type: String, maxlength: 200 },
            competitors: { type: [String], default: [] },
          },
          { _id: false },
        ),
      ],
      default: [],
    },
  },
  { timestamps: true},
);

BrandSchema.index({ name: "text", tagline: "text" });
attachMediaKeyPreSave(BrandSchema, ["logoUrl"]);

export type Brand = InferSchemaType<typeof BrandSchema> & { _id: Types.ObjectId; pub_id: string };
export const BrandModel = model<Brand>("Brand", BrandSchema);
