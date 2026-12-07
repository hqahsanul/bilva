import { ApiError } from "../errors/index.js";
import type { PlatformReport } from "../models/platform-report.model.js";
import { BrandModel } from "../models/brand.model.js";
import { CampaignModel } from "../models/campaign.model.js";
import { CreatorModel } from "../models/creator.model.js";
import { EventModel } from "../models/event.model.js";
import { MessageModel } from "../models/message.model.js";
import { ThreadModel } from "../models/thread.model.js";
import { UserModel } from "../models/user.model.js";

type TargetType = PlatformReport["targetType"];

export async function assertReportTargetExists(targetType: TargetType, targetId: string) {
  const exists = await (async () => {
    switch (targetType) {
      case "creator":
        return CreatorModel.exists({ _id: targetId });
      case "brand":
        return BrandModel.exists({ _id: targetId });
      case "user":
        return UserModel.exists({ _id: targetId });
      case "event":
        return EventModel.exists({ _id: targetId });
      case "campaign":
        return CampaignModel.exists({ _id: targetId });
      case "thread":
        return ThreadModel.exists({ _id: targetId });
      case "message":
        return MessageModel.exists({ _id: targetId });
      default:
        return null;
    }
  })();
  if (!exists) throw ApiError.notFound("Report target not found");
}
