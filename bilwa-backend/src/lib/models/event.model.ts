import { Schema, model, type InferSchemaType } from "mongoose";
import { attachMediaKeyPreSave } from "../storage/mediaKey.js";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

const EventSchema = new Schema(
  {
    pub_id: pubIdField("evt"),
    /** Human-readable URL segment (unique). */
    slug: { type: String, required: true, trim: true, lowercase: true, index: true, unique: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    visibility: { type: String, enum: ["public", "private"], default: "public", index: true },
    status: { type: String, enum: ["draft", "published", "cancelled"], default: "draft", index: true },
    startsAt: { type: Date, required: true, index: true },
    endsAt: Date,
    locationLabel: String,
    city: String,
    country: String,
    /** Brand-owned event (e.g. sponsored). */
    ownerBrandId: { type: String, index: true },
    /** Creator-organized event (e.g. meetup). */
    ownerCreatorId: { type: String, index: true },
    /** Optional sponsor when creator-led. */
    sponsorBrandId: { type: String, index: true },
    bannerUrl: String,
    category: String,
    tags: { type: [String], default: [] },
    mapUrl: String,
    lineup: {
      type: [
        new Schema(
          {
            creatorId: { type: Schema.Types.ObjectId, ref: 'Creator', required: true },
            role: { type: String, maxlength: 120 },
            sortOrder: { type: Number, default: 0 },
          },
          { _id: false },
        ),
      ],
      default: [],
    },
    sessions: {
      type: [
        new Schema(
          {
            id: { type: String, default: () => newId("ess") },
            title: { type: String, required: true, maxlength: 200 },
            startsAt: { type: Date, required: true },
            endsAt: Date,
            locationLabel: String,
          },
          { _id: false },
        ),
      ],
      default: [],
    },
    /** HMAC-SHA256 of optional gate code for `visibility: private` (see `event-access-code` util). */
    privateAccessCodeHash: { type: String, maxlength: 255 },
    remindersSentAt: { type: Date },
    thankYousSentAt: { type: Date },
    brandColor: { type: String, default: "#0F172A" },
    customDomain: { type: String, trim: true, lowercase: true, index: true, sparse: true, unique: true },
    hideWatermark: { type: Boolean, default: false },
    timezone: { type: String, default: "UTC" },
    facebookPixelId: { type: String },
    googleAnalyticsId: { type: String },
    customQuestions: {
      type: [
        new Schema(
          {
            id: { type: String, required: true },
            type: { type: String, enum: ["text", "select", "checkbox"], required: true },
            label: { type: String, required: true, maxlength: 200 },
            required: { type: Boolean, default: false },
            options: { type: [String], default: [] },
          },
          { _id: false }
        ),
      ],
      default: [],
    },
  },
  { timestamps: true },
);

EventSchema.index({ ownerBrandId: 1, status: 1, startsAt: -1 });
EventSchema.index({ ownerCreatorId: 1, status: 1, startsAt: -1 });
attachMediaKeyPreSave(EventSchema, ["bannerUrl"]);

export type Event = InferSchemaType<typeof EventSchema> & { _id: Types.ObjectId; pub_id: string };
export const EventModel = model<Event>("Event", EventSchema);
