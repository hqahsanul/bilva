import { Router } from "express";
import type { Request, Response } from "express";
import { env } from "../lib/index.js";
import {
  handleInstagramComment,
  handleInstagramMessage,
} from "../lib/integrations/meta/automation.js";
import {
  parseInstagramWebhookPayload,
  verifyMetaWebhookSignature,
} from "../lib/integrations/meta/graph.js";

export const metaWebhookRouter = Router();

metaWebhookRouter.get("/", (req: Request, res: Response) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (mode === "subscribe" && token === env.META_WEBHOOK_VERIFY_TOKEN && typeof challenge === "string") {
    res.status(200).send(challenge);
    return;
  }
  res.status(403).send("Forbidden");
});

metaWebhookRouter.post("/", async (req: Request, res: Response) => {
  const raw = req.body as Buffer;
  if (!Buffer.isBuffer(raw)) {
    res.status(400).send("Expected raw body");
    return;
  }

  console.log("meta/webhook", JSON.parse(raw.toString("utf8")));

  if (env.META_INSTAGRAM_APP_SECRET && !verifyMetaWebhookSignature(raw, req.headers["x-hub-signature-256"] as string | undefined)) {
    console.log("meta/webhook invalid signature");
    res.status(403).send("Invalid signature");
    return;
  }

  let payload: unknown;
  try {
    payload = JSON.parse(raw.toString("utf8"));
  } catch (err) {
    console.error("Instagram webhook: invalid JSON body", err);
    res.status(400).send("Invalid JSON");
    return;
  }

  res.status(200).send("EVENT_RECEIVED");

  let comments: ReturnType<typeof parseInstagramWebhookPayload>["comments"] = [];
  let messages: ReturnType<typeof parseInstagramWebhookPayload>["messages"] = [];
  
  try {
    ({ comments, messages } = parseInstagramWebhookPayload(payload));
    console.log("Instagram webhook parsed", {
      commentCount: comments.length,
      messageCount: messages.length,
    });
    console.log("meta/webhook comments", comments);
    console.log("meta/webhook messages", messages);
  } catch (err) {
    console.error("Instagram webhook: parseInstagramWebhookPayload threw", err);
  }

  for (const comment of comments) {
    handleInstagramComment(comment).catch((err) =>
      console.error("instagram comment handler failed", err),
    );
  }
  for (const message of messages) {
    handleInstagramMessage(message).catch((err) =>
      console.error("instagram message handler failed", err),
    );
  }
});
