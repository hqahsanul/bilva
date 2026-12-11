import amqplib, { type Channel, type ChannelModel, type ConfirmChannel, type ConsumeMessage } from "amqplib";
import { env } from "../config/env.js";
import { logger } from "../logger/index.js";
import { queueConsumed, queuePublished } from "../metrics/index.js";
import { RoutingKeys, type TopicName } from "./topics.js";

let connection: ChannelModel | null = null;
let channel: Channel | null = null;
let confirmChannel: ConfirmChannel | null = null;

export interface QueueEnvelope<T = unknown> {
  topic: TopicName;
  occurredAt: string;
  traceId?: string;
  actor?: { userId?: string; role?: string };
  payload: T;
  attempt?: number;
}

export const connectRabbit = async (): Promise<Channel> => {
  if (channel) return channel;
  connection = await amqplib.connect(env.RABBITMQ_URL);
  connection.on("error", (err) => logger.error("rabbit error", { err: err.message }));
  connection.on("close", () => logger.warn("rabbit closed"));

  channel = await connection.createChannel();
  await channel.assertExchange(env.RABBITMQ_EXCHANGE, "topic", { durable: true });
  await channel.assertExchange(env.RABBITMQ_DLX, "topic", { durable: true });
  logger.info("rabbit connected", { exchange: env.RABBITMQ_EXCHANGE });
  return channel;
};

export const closeRabbit = async () => {
  try {
    await confirmChannel?.close();
    await channel?.close();
    await connection?.close();
  } catch {
    /* noop */
  }
  channel = null;
  confirmChannel = null;
  connection = null;
};

export const rabbitHealth = (): boolean => Boolean(connection && channel);

export const publish = async <T>(
  topic: TopicName,
  payload: T,
  opts: { traceId?: string; actor?: QueueEnvelope["actor"] } = {},
): Promise<void> => {
  const ch = channel ?? (await connectRabbit());
  const envelope: QueueEnvelope<T> = {
    topic,
    occurredAt: new Date().toISOString(),
    payload,
    traceId: opts.traceId,
    actor: opts.actor,
  };
  ch.publish(
    env.RABBITMQ_EXCHANGE,
    RoutingKeys[topic],
    Buffer.from(JSON.stringify(envelope)),
    { contentType: "application/json", persistent: true },
  );
  queuePublished.labels(topic).inc();
};

/** Waits for the broker ack so the outbox is marked published only after RabbitMQ has the message. */
export const publishConfirmed = async <T>(
  topic: TopicName,
  payload: T,
  opts: { traceId?: string; actor?: QueueEnvelope["actor"] } = {},
): Promise<void> => {
  await connectRabbit();
  if (!connection) throw new Error("rabbit connection missing");
  if (!confirmChannel) {
    confirmChannel = await connection.createConfirmChannel();
    await confirmChannel.assertExchange(env.RABBITMQ_EXCHANGE, "topic", { durable: true });
  }
  const envelope: QueueEnvelope<T> = {
    topic,
    occurredAt: new Date().toISOString(),
    payload,
    traceId: opts.traceId,
    actor: opts.actor,
  };
  const body = Buffer.from(JSON.stringify(envelope));
  await new Promise<void>((resolve, reject) => {
    confirmChannel!.publish(
      env.RABBITMQ_EXCHANGE,
      RoutingKeys[topic],
      body,
      { contentType: "application/json", persistent: true },
      (err) => (err ? reject(err) : resolve()),
    );
  });
  queuePublished.labels(topic).inc();
};

export interface ConsumerOptions {
  queueName: string;
  topic: TopicName;
  prefetch?: number;
  maxAttempts?: number;
}

export const consume = async <T>(
  opts: ConsumerOptions,
  handler: (env: QueueEnvelope<T>, raw: ConsumeMessage) => Promise<void>,
): Promise<void> => {
  const ch = channel ?? (await connectRabbit());
  const dlqName = `${opts.queueName}.dlq`;
  await ch.assertQueue(dlqName, {
    durable: true,
    arguments: { "x-message-ttl": 7 * 24 * 60 * 60 * 1000 },
  });
  await ch.bindQueue(dlqName, env.RABBITMQ_DLX, RoutingKeys[opts.topic]);

  await ch.assertQueue(opts.queueName, {
    durable: true,
    arguments: {
      "x-dead-letter-exchange": env.RABBITMQ_DLX,
      "x-dead-letter-routing-key": RoutingKeys[opts.topic],
    },
  });
  await ch.bindQueue(opts.queueName, env.RABBITMQ_EXCHANGE, RoutingKeys[opts.topic]);
  await ch.prefetch(opts.prefetch ?? 16);

  ch.consume(
    opts.queueName,
    async (msg) => {
      if (!msg) return;
      try {
        const envelope = JSON.parse(msg.content.toString()) as QueueEnvelope<T>;
        await handler(envelope, msg);
        ch.ack(msg);
        queueConsumed.labels(opts.topic, "ack").inc();
      } catch (err) {
        const attempt = (msg.properties.headers?.["x-attempt"] as number | undefined) ?? 1;
        const maxAttempts = opts.maxAttempts ?? 5;
        logger.error("consumer error", {
          err: (err as Error).message,
          topic: opts.topic,
          attempt,
        });
        if (attempt >= maxAttempts) {
          ch.nack(msg, false, false);
          queueConsumed.labels(opts.topic, "dead").inc();
        } else {
          ch.sendToQueue(opts.queueName, msg.content, {
            persistent: true,
            contentType: "application/json",
            headers: { ...msg.properties.headers, "x-attempt": attempt + 1 },
          });
          ch.ack(msg);
          queueConsumed.labels(opts.topic, "retry").inc();
        }
      }
    },
    { noAck: false },
  );

  logger.info("consumer started", { queue: opts.queueName, topic: opts.topic });
};
