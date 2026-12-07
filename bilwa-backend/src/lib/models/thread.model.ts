import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

const ParticipantSubSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    role: { type: String, enum: ["brand", "creator"], required: true },
    name: String,
    handle: String,
    img: String,
  },
  { _id: false },
);

const ThreadSchema = new Schema(
  {
    pub_id: pubIdField("thr"),
    kind: {
      type: String,
      enum: ["campaign", "direct", "event", "sponsorship", "clip"],
      required: true,
      index: true,
    },
    campaignId: { type: Schema.Types.ObjectId, ref: 'Campaign', index: true },
    eventId: { type: Schema.Types.ObjectId, ref: 'Event', index: true },
    sponsorshipRequestId: { type: Schema.Types.ObjectId, ref: 'SponsorshipRequest', index: true, sparse: true },
    clipCampaignId: { type: Schema.Types.ObjectId, ref: 'ClipCampaign', index: true, sparse: true },
    brandId: { type: Schema.Types.ObjectId, ref: 'Brand', index: true },
    creatorId: { type: Schema.Types.ObjectId, ref: 'Creator', index: true },
    participants: { type: [ParticipantSubSchema], default: [] },
    participantUserIds: { type: [{ type: Schema.Types.ObjectId, ref: 'User' }], default: [], index: true },
    preview: { type: String, default: "" },
    lastMessageAt: { type: Date, default: () => new Date(), index: true },
    unreadByUser: { type: Map, of: Number, default: {} },
  },
  { timestamps: true},
);

ThreadSchema.index({ kind: 1, brandId: 1, creatorId: 1 }, { unique: false });
ThreadSchema.index({ sponsorshipRequestId: 1 }, { unique: true, sparse: true });
ThreadSchema.index(
  { campaignId: 1, creatorId: 1 },
  { unique: true, partialFilterExpression: { campaignId: { $exists: true, $ne: null } } },
);
ThreadSchema.index(
  { clipCampaignId: 1, creatorId: 1 },
  { unique: true, partialFilterExpression: { clipCampaignId: { $exists: true, $ne: null } } },
);
ThreadSchema.index({ eventId: 1 }, { unique: true, sparse: true });
ThreadSchema.index({ participantUserIds: 1, lastMessageAt: -1 });

export type Thread = InferSchemaType<typeof ThreadSchema> & { _id: Types.ObjectId; pub_id: string };
export const ThreadModel = model<Thread>("Thread", ThreadSchema);

// Drop old faulty compound indexes if present in MongoDB database
void (async () => {
  await ThreadModel.collection.dropIndex("campaignId_1_creatorId_1").catch(() => {});
  // Shared DB: chat-service peer index was sparse and blocked multiple clip threads per creator.
  await ThreadModel.collection.dropIndex("kind_1_creatorId_1_peerCreatorId_1").catch(() => {});
})();
