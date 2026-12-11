import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

const FileSchema = new Schema(
  {
    pub_id: pubIdField("fil"),
    // Absent for system imports (landing assets copied into the media library).
    ownerUserId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    bucket: String,
    key: { type: String, required: true },
    url: String,
    name: String,
    mimeType: String,
    size: Number,
    status: { type: String, enum: ["pending", "uploaded"], default: "pending", index: true },
    /** CRM media library: set for files managed under /crm/media. */
    library: { type: Boolean, default: false, index: true },
    folder: { type: String, trim: true, lowercase: true },
    alt: { type: String, trim: true },
    /** Original path for assets imported from the landing page (dedupes re-seeding). */
    sourcePath: { type: String, trim: true, index: true },
    deletedAt: Date,
  },
  { timestamps: true},
);

FileSchema.index({ ownerUserId: 1, createdAt: -1 });
FileSchema.index({ library: 1, folder: 1, createdAt: -1 });

export type FileDoc = InferSchemaType<typeof FileSchema> & { _id: Types.ObjectId; pub_id: string };
export const FileModel = model<FileDoc>("File", FileSchema);
