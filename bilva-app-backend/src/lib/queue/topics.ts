export const Topics = {
  NotificationCreate: "notification.create",
  EmailSend: "email.send",
  OrderPlaced: "order.placed",
  MetalRateUpdated: "metal-rate.updated",
  LandingContentUpdated: "landing-content.updated",
} as const;

export type TopicName = (typeof Topics)[keyof typeof Topics];

export const RoutingKeys: Record<TopicName, string> = {
  [Topics.NotificationCreate]: "notification.create",
  [Topics.EmailSend]: "email.send",
  [Topics.OrderPlaced]: "order.placed",
  [Topics.MetalRateUpdated]: "metal-rate.updated",
  [Topics.LandingContentUpdated]: "landing-content.updated",
};
