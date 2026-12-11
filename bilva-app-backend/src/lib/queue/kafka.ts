import { Kafka, type Consumer, type Producer, logLevel } from "kafkajs";
import { env } from "../config/env.js";
import { logger } from "../logger/index.js";

export const KafkaTopics = {
  orders: "bilwa.orders",
  metalRates: "bilwa.metal-rates",
  landingContent: "bilwa.landing-content",
  email: "bilwa.email",
} as const;

let producer: Producer | null = null;
let consumer: Consumer | null = null;
let started = false;

function brokers() {
  return env.KAFKA_BROKERS.split(",")
    .map((broker) => broker.trim())
    .filter(Boolean);
}

function client() {
  return new Kafka({
    clientId: env.KAFKA_CLIENT_ID || env.SERVICE_NAME,
    brokers: brokers(),
    logLevel: logLevel.NOTHING,
    retry: { retries: 5, initialRetryTime: 300 },
  });
}

export const kafkaHealth = () => started;

export async function connectKafka() {
  if (producer) return producer;
  const kafka = client();
  const admin = kafka.admin();
  await admin.connect();
  await admin.createTopics({
    waitForLeaders: true,
    topics: Object.values(KafkaTopics).map((topic) => ({
      topic,
      numPartitions: 1,
      replicationFactor: 1,
    })),
  });
  await admin.disconnect();

  producer = kafka.producer({
    idempotent: true,
    maxInFlightRequests: 1,
    allowAutoTopicCreation: false,
  });
  await producer.connect();
  started = true;
  logger.info("kafka connected", { brokers: brokers().join(",") });
  return producer;
}

export async function publishKafkaEvent(input: {
  topic: string;
  key: string;
  eventId: string;
  kind: string;
  payload: unknown;
}) {
  const active = producer ?? (await connectKafka());
  await active.send({
    topic: input.topic,
    acks: -1,
    messages: [
      {
        key: input.key,
        value: JSON.stringify({
          eventId: input.eventId,
          kind: input.kind,
          payload: input.payload,
          occurredAt: new Date().toISOString(),
        }),
        headers: { eventId: input.eventId, kind: input.kind },
      },
    ],
  });
}

export async function startKafkaConsumer(
  each: (message: { eventId: string; kind: string; payload: unknown }) => Promise<void>,
) {
  if (consumer) return;
  const kafka = client();
  consumer = kafka.consumer({ groupId: `${env.SERVICE_NAME}.domain` });
  await consumer.connect();
  await consumer.subscribe({
    topics: [...Object.values(KafkaTopics)],
    fromBeginning: true,
  });
  await consumer.run({
    autoCommit: true,
    eachMessage: async ({ message }) => {
      if (!message.value) return;
      const body = JSON.parse(message.value.toString()) as {
        eventId?: string;
        kind?: string;
        payload?: unknown;
      };
      if (!body.eventId || !body.kind) return;
      await each({ eventId: body.eventId, kind: body.kind, payload: body.payload });
    },
  });
  logger.info("kafka consumer started", { group: `${env.SERVICE_NAME}.domain` });
}

export async function closeKafka() {
  await Promise.allSettled([consumer?.disconnect(), producer?.disconnect()]);
  consumer = null;
  producer = null;
  started = false;
}
