import { Schema, model, type InferSchemaType, type HydratedDocument } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

const UserSchema = new Schema(
  {
    pub_id: pubIdField("usr"),
    email: { type: String, required: true, lowercase: true, trim: true },
    passwordHash: { type: String },
    name: { type: String, required: true, trim: true },
    role: { type: String, enum: ["brand", "creator", "shopper", "staff", "admin"], required: true, index: true },
    avatarUrl: { type: String },
    emailVerifiedAt: { type: Date },
    origin: { type: String, enum: ["platform", "linkme"], default: "platform" },
  /** Meta / Facebook user id for social login. */
  metaUserId: { type: String, index: true, sparse: true },
  /** Instagram user id (from Instagram Business Login) for social login. */
  instagramUserId: { type: String, index: true, sparse: true },
  /** X (Twitter) user id for social login. */
  xUserId: { type: String, index: true, sparse: true },
  /** Google account id (OpenID `sub`) for social login. */
  googleUserId: { type: String, index: true, sparse: true },
    authProvider: { type: String, enum: ["email", "phone", "facebook", "x", "google", "apple", "instagram"], default: "email" },
    /** Customer mobile number in E.164 (`+91…`). Set for shoppers signing in with OTP. */
    phone: { type: String, trim: true, sparse: true, unique: true },
    refreshTokenIds: { type: [String], default: [] },
    lastLoginAt: { type: Date },
    /** Admin authenticator (TOTP). Secrets are AES-GCM encrypted; see lib/auth/totp.ts. */
    mfaSecretEnc: { type: String, select: false },
    /** Pending secret during enrolment; replaced on every login until enrolment completes. */
    mfaPendingSecretEnc: { type: String, select: false },
    mfaEnabledAt: { type: Date },
    /** Last accepted TOTP time step — blocks replaying the same code. */
    mfaLastStep: { type: Number },
  },
  { timestamps: true},
);

UserSchema.index({ email: 1 }, { unique: true });

export type User = InferSchemaType<typeof UserSchema> & { _id: Types.ObjectId; pub_id: string };
export type UserDoc = HydratedDocument<User>;
export const UserModel = model<User>("User", UserSchema);
