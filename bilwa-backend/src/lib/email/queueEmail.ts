import { publish } from "../queue/rabbitmq.js";
import { Topics } from "../queue/topics.js";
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
  await publish(Topics.EmailSend, payload);
}
