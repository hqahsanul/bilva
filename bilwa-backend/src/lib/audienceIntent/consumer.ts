import { consume, publish, Topics } from "../index.js";
import { logger } from "../logger/index.js";
import type { QueueEnvelope } from "../queue/rabbitmq.js";
import { persistAudienceIntents, persistIntentAlerts } from "./service.js";

type CreatorPayload = { creatorId: string };

export async function startAudienceIntentConsumers() {
  await consume<CreatorPayload>(
    { queueName: "main.intent.aggregate", topic: Topics.IntentAggregate, prefetch: 8 },
    async (env: QueueEnvelope<CreatorPayload>) => {
      const creatorId = env.payload.creatorId;
      await persistAudienceIntents(creatorId);
      await publish(Topics.IntentAlert, { creatorId });
    },
  );

  await consume<CreatorPayload>(
    { queueName: "main.intent.alert", topic: Topics.IntentAlert, prefetch: 8 },
    async (env: QueueEnvelope<CreatorPayload>) => {
      await persistIntentAlerts(env.payload.creatorId);
    },
  );

  logger.info("audience intent consumers started");
}
