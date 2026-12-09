export const Topics = {
  NotificationCreate: "notification.create",
  EmailSend: "email.send",
} as const;

export type TopicName = (typeof Topics)[keyof typeof Topics];

export const RoutingKeys: Record<TopicName, string> = {
  [Topics.NotificationCreate]: "notification.create",
  [Topics.EmailSend]: "email.send",
};
