import { Schema, model, Document } from "mongoose";

export interface IKnowledgeDoc extends Document {
  pub_id: string;
  title: string;
  category: "privacy_policy" | "terms_of_service" | "faq" | "how_it_works" | "refund_policy" | "general";
  content: string;
  fileUrl?: string;
  isActive: boolean;
  wordCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const KnowledgeDocSchema = new Schema<IKnowledgeDoc>(
  {
    pub_id: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      enum: ["privacy_policy", "terms_of_service", "faq", "how_it_works", "refund_policy", "general"],
      default: "general",
      index: true,
    },
    content: {
      type: String,
      required: true,
    },
    fileUrl: {
      type: String,
      default: "",
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    wordCount: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

KnowledgeDocSchema.pre("save", function (next) {
  if (this.content) {
    this.wordCount = this.content.trim().split(/\s+/).filter(Boolean).length;
  }
  next();
});

export const KnowledgeDocModel = model<IKnowledgeDoc>("KnowledgeDoc", KnowledgeDocSchema);
