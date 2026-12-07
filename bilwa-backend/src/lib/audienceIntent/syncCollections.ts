import type { Types } from "mongoose";
import {
  AudienceIntentActionModel,
  AudienceIntentEvidenceModel,
  AudienceIntentIdeaModel,
} from "../models/index.js";

type IntentDoc = {
  _id: Types.ObjectId;
  creatorId: Types.ObjectId;
  clusterIds?: Types.ObjectId[];
  commentIds?: Types.ObjectId[];
  actions?: Array<{
    actionType: string;
    title: string;
    description: string;
    priority: string;
    status: string;
  }>;
  ideas?: Array<{
    title: string;
    description: string;
    format: string;
    hook: string;
    platform?: string;
    ideaType?: string;
  }>;
};

export async function syncIntentCollections(intent: IntentDoc) {
  const intentId = intent._id;
  const creatorId = intent.creatorId;
  const clusterId = intent.clusterIds?.[0] ?? null;

  await AudienceIntentEvidenceModel.deleteMany({ intentId });
  if (intent.commentIds?.length) {
    await AudienceIntentEvidenceModel.insertMany(
      intent.commentIds.map((commentId) => ({
        creatorId,
        intentId,
        commentId,
        clusterId,
        relevanceScore: 1,
      })),
      { ordered: false },
    ).catch(() => undefined);
  }

  await AudienceIntentActionModel.deleteMany({ intentId });
  if (intent.actions?.length) {
    await AudienceIntentActionModel.insertMany(
      intent.actions.map((action) => ({
        creatorId,
        intentId,
        actionType: action.actionType,
        title: action.title,
        description: action.description,
        priority: action.priority,
        status: action.status,
      })),
      { ordered: false },
    ).catch(() => undefined);
  }

  await AudienceIntentIdeaModel.deleteMany({ intentId });
  if (intent.ideas?.length) {
    await AudienceIntentIdeaModel.insertMany(
      intent.ideas.map((idea, sortOrder) => ({
        creatorId,
        intentId,
        ideaType: idea.ideaType || "content",
        title: idea.title,
        description: idea.description,
        hook: idea.hook,
        format: idea.format,
        platform: idea.platform || "youtube",
        sortOrder,
      })),
      { ordered: false },
    ).catch(() => undefined);
  }
}
