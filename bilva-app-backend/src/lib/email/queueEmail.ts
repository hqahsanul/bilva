import { logger } from "../logger/index.js";
import { publishKafkaEvent } from "../queue/kafka.js";
import { buildResendTemplateVariables, type TemplatedEmailInput } from "./templateVariables.js";

export type QueuedEmailPayload = {
  to: string;
  subject: string;
  text: string;
  template: Record<string, string>;
};

/** Queue a transactional email via write-service (Resend template when configured). */
export async function queueTemplatedEmail(input: TemplatedEmailInput & { to: string; text?: string }) {
  const template = buildResendTemplateVariables(input);
  const payload: QueuedEmailPayload = {
    to: input.to.trim().toLowerCase(),
    subject: input.subject,
    text: input.text ?? input.preheader,
    template,
  };
  try {
    await publishKafkaEvent({
      topic: "bilwa.email",
      key: payload.to,
      eventId: `email:${payload.to}:${payload.subject}`,
      kind: "email",
      payload,
    });
  } catch (err) {
    logger.warn("email event was not published", { err: (err as Error).message });
  }
}
