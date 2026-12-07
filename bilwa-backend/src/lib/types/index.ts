export type AppRole = "brand" | "creator";

export type CampaignStatus = "draft" | "live" | "in-progress" | "completed" | "cancelled";

export type InvitationStatus = "invited" | "accepted" | "hired" | "declined";

export type DeliverableType = "post" | "reel" | "story" | "carousel";

export type DeliverableStatus = "pending" | "submitted" | "approved" | "rejected";

export type ThreadKind = "campaign" | "direct" | "event";

export type MessageType = "text" | "offer" | "file" | "image" | "system";

export type WithdrawalMethodType = "bank" | "paypal";

export type WithdrawalStatus = "requested" | "processing" | "paid" | "failed";

export type TransactionType =
  | "topup"
  | "deposit"
  | "campaign-spend"
  | "event-ticket"
  | "payout"
  | "refund"
  | "fee";

export type ReviewSubject = "creator" | "brand" | "campaign";
