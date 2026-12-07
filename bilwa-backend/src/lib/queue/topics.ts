export const Topics = {
  MessageCreate: "chat.message.create",
  ThreadUpsert: "chat.thread.upsert",
  NotificationCreate: "notification.create",
  AuditEvent: "audit.event",
  DeliverySubmitted: "campaign.delivery.submitted",
  InvitationStatusChanged: "campaign.invitation.changed",
  WalletTransaction: "wallet.transaction.create",
  EventLiveUpdate: "event.live.update",
  EmailSend: "email.send",
  IntentAggregate: "intent.aggregate",
  IntentCanonicalize: "intent.canonicalize",
  IntentScore: "intent.score",
  IntentTrend: "intent.trend",
  IntentRecommend: "intent.recommend",
  IntentSummary: "intent.summary",
  IntentAlert: "intent.alert",
} as const;

export type TopicName = (typeof Topics)[keyof typeof Topics];

export const RoutingKeys: Record<TopicName, string> = {
  [Topics.MessageCreate]: "chat.message.create",
  [Topics.ThreadUpsert]: "chat.thread.upsert",
  [Topics.NotificationCreate]: "notification.create",
  [Topics.AuditEvent]: "audit.event",
  [Topics.DeliverySubmitted]: "campaign.delivery.submitted",
  [Topics.InvitationStatusChanged]: "campaign.invitation.changed",
  [Topics.WalletTransaction]: "wallet.transaction.create",
  [Topics.EventLiveUpdate]: "event.live.update",
  [Topics.EmailSend]: "email.send",
  [Topics.IntentAggregate]: "intent.aggregate",
  [Topics.IntentCanonicalize]: "intent.canonicalize",
  [Topics.IntentScore]: "intent.score",
  [Topics.IntentTrend]: "intent.trend",
  [Topics.IntentRecommend]: "intent.recommend",
  [Topics.IntentSummary]: "intent.summary",
  [Topics.IntentAlert]: "intent.alert",
};
