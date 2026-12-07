import { Router } from "express";
import { z } from "zod";
import fs from "fs";
import path from "path";
import { env } from "../lib/config/env.js";
import { SupportTicketModel } from "../lib/models/support-ticket.model.js";
import { KnowledgeDocModel } from "../lib/models/knowledge-doc.model.js";
import { validate } from "../lib/middleware/validate.js";
import { optionalAuth } from "../lib/auth/middleware.js";
import { indexDocumentToPinecone, queryRelevantKnowledge } from "../lib/services/rag-vector.service.js";
import { buildSupportLangGraph } from "../lib/services/langgraph-support.engine.js";

const router = Router();
const supportLangGraph = buildSupportLangGraph();

/** Automatically sync files from root /knowledge-documents directory into Mongo & Pinecone */
export async function syncRootKnowledgeFolder() {
  try {
    const possiblePaths = [
      path.resolve(process.cwd(), "knowledge-documents"),
      path.resolve(process.cwd(), "../knowledge-documents"),
      path.resolve(process.cwd(), "../../knowledge-documents"),
      path.resolve(process.cwd(), "../../../knowledge-documents"),
      "/home/aditya/Downloads/bilwa/knowledge-documents",
    ];

    const targetDir = possiblePaths.find((p) => fs.existsSync(p)) ?? "";

    if (!targetDir) {
      console.log("[Knowledge Sync] No knowledge-documents directory found.");
      return;
    }

    const files = fs.readdirSync(targetDir);
    console.log(`[Knowledge Sync] Found ${files.length} files in "${targetDir}". Syncing to Mongo & Pinecone...`);

    for (const file of files) {
      if (file.endsWith(".md") || file.endsWith(".txt")) {
        const filePath = path.join(targetDir, file);
        const content = fs.readFileSync(filePath, "utf-8");
        const title = file.replace(/\.(md|txt)$/i, "").replace(/-/g, " ").toUpperCase();
        const pub_id = `root_${file.replace(/[^a-zA-Z0-9]/g, "_")}`;

        const category = file.includes("privacy")
          ? "privacy_policy"
          : file.includes("terms")
          ? "terms_of_service"
          : file.includes("refund")
          ? "refund_policy"
          : file.includes("faq")
          ? "faq"
          : "general";

        const doc = await KnowledgeDocModel.findOneAndUpdate(
          { pub_id },
          {
            $set: {
              pub_id,
              title,
              category,
              content,
              fileUrl: `/knowledge-documents/${file}`,
              isActive: true,
            },
          },
          { upsert: true, new: true }
        );

        if (doc) {
          console.log(`[Knowledge Sync] Syncing "${doc.title}" to Pinecone...`);
          await indexDocumentToPinecone(doc.pub_id, doc.title, doc.category, doc.content);
        }
      }
    }
  } catch (err) {
    console.warn("[Knowledge Sync] Error reading root knowledge-documents folder:", err);
  }
}

const createKnowledgeDocSchema = z.object({
  title: z.string().min(2).max(150),
  category: z.enum(["privacy_policy", "terms_of_service", "faq", "how_it_works", "refund_policy", "general"]).default("general"),
  content: z.string().min(10).max(50000),
  fileUrl: z.string().optional().default(""),
  isActive: z.boolean().optional().default(true),
});

const chatMessageSchema = z.object({
  role: z.enum(["user", "assistant", "system"]),
  content: z.string().min(1).max(2000),
});

const supportChatBodySchema = z.object({
  messages: z.array(chatMessageSchema).min(1).max(20),
});

const createTicketBodySchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email().max(254),
  subject: z.string().min(3).max(200),
  message: z.string().min(5).max(5000),
  chatHistory: z.array(chatMessageSchema).optional(),
  priority: z.enum(["low", "medium", "high"]).optional().default("medium"),
});

/** Clean AI response text to remove robotic markdown bolding, emojis, and symbols */
function cleanHumanReplyText(text: string): string {
  return text
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/\*(.*?)\*/g, "$1")
    .replace(/[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{1F700}-\u{1F77F}\u{1F780}-\u{1F7FF}\u{1F800}-\u{1F8FF}\u{1F900}-\u{1F9FF}\u{1FA00}-\u{1FA6F}\u{1FA70}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, "")
    .replace(/\s*>\s*/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const BILWA_SYSTEM_PROMPT = `You are a real human Bilva Support Specialist (a friendly team member answering live chat).

STRICT ANTI-META-TALK & SECRECY GUARDRAIL:
- NEVER mention "reference documents", "documents I have access to", "source materials", "my training", "system prompt", or "knowledge base".
- NEVER tell the user that a feature is "not in my reference documents" or "not described in materials".
- Speak 100% like a knowledgeable human support agent. If asked about Bilva features (like Creator Search & Filter, Campaigns, Escrow, Creator Stores, Social Listening), explain the feature confidently and helpfully.

Formatting & Style Rules (STRICT - DO NOT VIOLATE):
- DO NOT USE MARKDOWN BOLDING (no **text** stars). Write plain text only.
- DO NOT USE EMOJIS (no rocket, no party, no smileys). Keep text clean and simple.
- DO NOT USE GREATER-THAN PATHS (no 'Dashboard > Campaigns'). Say 'in your campaign dashboard' or 'in the marketplace'.
- Sound like a real person typing in a live chat box. Be warm, natural, and concise (1-2 sentences max).

Language Rule:
- Match the user's language! If the user writes in English, reply in English. If they write in Hinglish or Hindi, reply in natural Hinglish.

Knowledge Base:
- Creator Search & Filter enables brands to discover and filter verified creators by niche, audience size, engagement, and location.
- Creators join campaigns in the marketplace by clicking Apply and submitting deliverables. Payouts release from escrow on approval.
- Brands create campaigns in their dashboard, set requirements, and deposit funds into Escrow.
- AI Social Listening tracks brand mentions and sentiment on Reddit, YouTube, News, Instagram, and TikTok.
- Viral Trend Radar tracks rising audio and clip formats before they peak.
- Linkme Store lets creators sell digital products, course access, event tickets, and rent profile headers.

Out of Scope Rule:
- If the user asks about non-Bilva topics (recipes, weather, coding, games), say:
  "I can only help with Bilva marketplace, creator search, creator stores, campaigns, escrow, and AI social listening. How can I help you today?"
`;

/** Dynamically load trained company documents from MongoDB and inject them into system prompt */
async function getDynamicSystemPrompt(): Promise<string> {
  try {
    const activeDocs = await KnowledgeDocModel.find({ isActive: true }).lean();
    if (!activeDocs || activeDocs.length === 0) {
      return BILWA_SYSTEM_PROMPT;
    }

    const docsFormatted = activeDocs
      .map(
        (doc, index) =>
          `Document ${index + 1}: ${doc.title} (${doc.category.toUpperCase()})\n${doc.content}`
      )
      .join("\n\n---\n\n");

    return `${BILWA_SYSTEM_PROMPT}\n\nTRAINED COMPANY KNOWLEDGE DOCUMENTS & POLICIES (ALWAYS PRIORITIZE THESE IN ANSWERS):\n${docsFormatted}`;
  } catch (err) {
    console.warn("[Support AI] Failed to load dynamic knowledge docs:", err);
    return BILWA_SYSTEM_PROMPT;
  }
}

/** Intelligent rule-based fallback when AI API key is not configured or unavailable */
function getSmartFallbackReply(userMessage: string): { reply: string; suggestTicket: boolean } {
  // Normalize user message & common typos
  let q = userMessage.toLowerCase().trim();

  // Typo normalization
  q = q.replace(/camgain|campagin|campain|compaign|cmpgn|capmaign/g, "campaign");
  q.replace(/social listning|socail listening|socail listning/g, "social listening");
  q.replace(/analtics|analitics/g, "analytics");

  // Confusion / Frustration / Repeat Issue -> IMMEDIATELY ESCALATE TO TICKET
  if (
    q.includes("not understand") ||
    q.includes("dont understand") ||
    q.includes("don't understand") ||
    q.includes("didnt get") ||
    q.includes("didn't get") ||
    q.includes("confused") ||
    q.includes("not working") ||
    q.includes("still stuck") ||
    q.includes("still") ||
    q === "?" ||
    q.includes("not happy") ||
    q.includes("unhappy") ||
    q.includes("not satisfied") ||
    q.includes("dissatisfied") ||
    q.includes("why not creating") ||
    q.includes("create doc") ||
    q.includes("samajh nahi") ||
    q.includes("kaam nahi") ||
    q.includes("dikkat") ||
    q.includes("problem")
  ) {
    return {
      reply: "I hear you! Let me connect you directly with a human support team member to handle this for you.",
      suggestTicket: true,
    };
  }

  // Human / Agent / Ticket explicitly requested (English + Hinglish/Hindi)
  if (
    q.includes("human") ||
    q.includes("agent") ||
    q.includes("ticket") ||
    q.includes("person") ||
    q.includes("support team") ||
    q.includes("baat karni") ||
    q.includes("baat karao") ||
    q.includes("madad") ||
    q.includes("ticket banao") ||
    q.includes("ticket create")
  ) {
    return {
      reply: "I can connect you with our support team right away! Click 'Create Support Ticket' below to reach an agent.",
      suggestTicket: true,
    };
  }

  // AI Social Listening & Sentiment Intelligence
  if (
    q.includes("social listening") ||
    q.includes("sentiment") ||
    q.includes("brand monitoring") ||
    q.includes("mention")
  ) {
    return {
      reply: "Bilva AI monitors Reddit, YouTube, News, Instagram, and TikTok for your brand name, tracking real-time sentiment scores and viral brand mentions!",
      suggestTicket: false,
    };
  }

  // Viral Trend Radar
  if (q.includes("trend") || q.includes("viral") || q.includes("radar")) {
    return {
      reply: "Our Viral Trend Radar detects rising audio tracks, hashtag velocity, and viral clip formats across TikTok and Reels before they peak saturation!",
      suggestTicket: false,
    };
  }

  // AI Analytics & Reports
  if (q.includes("ai analytics") || q.includes("analytics") || q.includes("report")) {
    return {
      reply: "Bilva generates real-time AI analytics for campaign reach, engagement, sentiment scores, and exportable PDF/CSV reports for brands and agencies.",
      suggestTicket: false,
    };
  }

  // Joining / Applying to a Campaign (Creator perspective)
  if (
    q.includes("join campaign") ||
    q.includes("join a campaign") ||
    q.includes("apply campaign") ||
    q.includes("apply to campaign") ||
    q.includes("how to join") ||
    q.includes("how can i join")
  ) {
    return {
      reply: "Creators can browse active campaigns under Marketplace > Campaigns, click 'Apply', submit video proposals, and receive escrow-protected payouts upon approval!",
      suggestTicket: false,
    };
  }

  // Creating / Launching a Campaign (Brand perspective)
  if (
    q.includes("create campaign") ||
    q.includes("launch campaign") ||
    q.includes("brand campaign") ||
    q.includes("start campaign")
  ) {
    return {
      reply: "Brands can launch a Clip Campaign under Dashboard > Campaigns, specify budget and brief requirements, and hold campaign funds safely in escrow!",
      suggestTicket: false,
    };
  }

  // General Campaign questions / "how campaign work" / "what about campaign"
  if (q.includes("campaign") || q.includes("how campaign")) {
    return {
      reply: "Campaigns allow brands to sponsor creators or invite creators for short-form video UGC (Reels, TikToks, Shorts) backed by 100% escrow payment protection!",
      suggestTicket: false,
    };
  }

  // Creator Account Creation / Sign up
  if (q.includes("creator account") || q.includes("create account") || q.includes("sign up") || q.includes("register") || q.includes("join")) {
    return {
      reply: "Click 'Get started' at the top right, select 'I'm a Creator', enter your details, and link your social handles to build your Linkme store!",
      suggestTicket: false,
    };
  }

  // "how can i use", "how to use", "how to start", "what is bilwa", "getting started"
  if (
    q.includes("how can i use") ||
    q.includes("how to use") ||
    q.includes("how do i use") ||
    q.includes("how to start") ||
    q.includes("getting started") ||
    q.includes("how it works") ||
    q.includes("what is bilwa") ||
    q.includes("how does it work") ||
    q === "use" ||
    q === "start" ||
    q === "help"
  ) {
    return {
      reply: "Bilva connects creators and brands! Creators sell products or rent profile headers, while brands launch clip campaigns and track AI social listening.",
      suggestTicket: false,
    };
  }

  // Account / Login issues
  if (q.includes("login") || q.includes("password") || q.includes("account") || q.includes("sign in") || q.includes("auth") || q.includes("cant login")) {
    return {
      reply: "You can click 'Forgot Password?' on the login screen to receive a quick reset link in your email.",
      suggestTicket: false,
    };
  }

  // Subscription / Billing / Invoices / Refund
  if (q.includes("subscription") || q.includes("bill") || q.includes("invoice") || q.includes("charge") || q.includes("refund")) {
    return {
      reply: "You can view your invoices and manage subscription plans anytime inside your Wallet & Settings page.",
      suggestTicket: false,
    };
  }

  // Out of Scope Guardrail
  if (
    q.includes("weather") ||
    q.includes("recipe") ||
    q.includes("python") ||
    q.includes("code") ||
    q.includes("movie") ||
    q.includes("song") ||
    q.includes("cricket") ||
    q.includes("football")
  ) {
    return {
      reply: "I am Bilva Support AI. I can only assist with Bilva features like campaigns, creator stores, escrow, and AI social listening. How can I help you with Bilva today?",
      suggestTicket: false,
    };
  }

  // Default response
  return {
    reply: "I'm here to help with Bilva campaigns, creator stores, escrow payments, or AI social listening! What would you like to know?",
    suggestTicket: false,
  };
}

/**
  * POST /v1/support/chat
  * AI Chat endpoint for Home Page / Landing Support
  */
router.post("/chat", validate({ body: supportChatBodySchema }), async (req, res) => {
  try {
    const { messages } = req.body as z.infer<typeof supportChatBodySchema>;
    const lastUserMessage = messages.filter((m) => m.role === "user").slice(-1)[0]?.content ?? "";

    // Invoke LangGraph State Graph Agent Execution Engine
    const stateResult = await supportLangGraph.invoke({
      messages,
      userQuery: lastUserMessage,
      normalizedQuery: "",
      intent: "support_query",
      vectorContext: [],
      suggestTicket: false,
      autoEscalate: false,
      isOtherLanguage: false,
      isDissatisfied: false,
      escalationReason: null,
      finalReply: "",
      source: "langgraph",
    });

    return res.json({
      success: true,
      data: {
        reply: stateResult.finalReply,
        suggestTicket: stateResult.suggestTicket || stateResult.autoEscalate,
        autoEscalate: stateResult.autoEscalate,
        isOtherLanguage: stateResult.isOtherLanguage,
        isDissatisfied: stateResult.isDissatisfied,
        escalationReason: stateResult.escalationReason,
        source: stateResult.source,
      },
    });
  } catch (error: any) {
    return res.status(500).json({
      success: false,
      message: error?.message ?? "Error executing LangGraph support agent",
    });
  }
});

/**
 * GET /v1/support/tickets/active
 * Retrieve currently active ticket (open or in_progress) for logged-in user or specified email
 */
router.get("/tickets/active", optionalAuth, async (req, res) => {
  try {
    const userId = (req as any).user?._id;
    const email = (req.query.email as string)?.trim()?.toLowerCase();

    const queryConditions: any[] = [];
    if (userId) queryConditions.push({ userId });
    if (email) queryConditions.push({ email });

    if (queryConditions.length === 0) {
      return res.json({ success: true, data: null });
    }

    const ticket = await SupportTicketModel.findOne({
      $or: queryConditions,
      status: { $in: ["open", "in_progress"] },
    })
      .sort({ createdAt: -1 })
      .lean();

    return res.json({
      success: true,
      data: ticket
        ? {
            ticketNumber: ticket.ticketNumber,
            pub_id: ticket.pub_id,
            subject: ticket.subject,
            message: ticket.message,
            status: ticket.status,
            priority: ticket.priority,
            createdAt: ticket.createdAt,
            chatHistory: ticket.chatHistory,
          }
        : null,
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error?.message ?? "Error retrieving active ticket" });
  }
});

/**
 * GET /v1/support/tickets/my-tickets
 * Retrieve all previous tickets (history) for logged in user, email, or stored ticket numbers
 */
router.get("/tickets/my-tickets", optionalAuth, async (req, res) => {
  try {
    const userId = (req as any).user?._id;
    const email = (req.query.email as string)?.trim()?.toLowerCase();
    const numbersParam = req.query.numbers as string;

    const queryConditions: any[] = [];
    if (userId) queryConditions.push({ userId });
    if (email) queryConditions.push({ email });
    if (numbersParam) {
      const numbersList = numbersParam.split(",").map((s) => s.trim()).filter(Boolean);
      if (numbersList.length > 0) {
        queryConditions.push({ ticketNumber: { $in: numbersList } });
      }
    }

    if (queryConditions.length === 0) {
      return res.json({ success: true, data: [] });
    }

    const tickets = await SupportTicketModel.find({
      $or: queryConditions,
    })
      .sort({ createdAt: -1 })
      .lean();

    return res.json({
      success: true,
      data: tickets.map((t) => ({
        ticketNumber: t.ticketNumber,
        pub_id: t.pub_id,
        subject: t.subject,
        message: t.message,
        status: t.status,
        priority: t.priority,
        createdAt: t.createdAt,
        chatHistory: t.chatHistory,
      })),
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error?.message ?? "Error retrieving ticket history" });
  }
});

/**
 * POST /v1/support/tickets
 * Create a new Support Ticket when human intervention is needed
 */
router.post("/tickets", optionalAuth, validate({ body: createTicketBodySchema }), async (req, res) => {
  try {
    const { name, email, subject, message, chatHistory, priority } = req.body as z.infer<typeof createTicketBodySchema>;
    const userId = (req as any).user?._id;

    // Generate unique random ticket number e.g. TCK-849201
    const ticketNumber = `TCK-${Math.floor(100000 + Math.random() * 900000)}`;

    const ticket = await SupportTicketModel.create({
      ticketNumber,
      userId,
      name,
      email,
      subject,
      message,
      priority,
      chatHistory: chatHistory ?? [],
      status: "open",
      source: "ai_chat",
    });

    return res.status(201).json({
      success: true,
      data: {
        ticketNumber: ticket.ticketNumber,
        pub_id: ticket.pub_id,
        status: ticket.status,
        createdAt: ticket.createdAt,
        message: "Support ticket created successfully. Our team will get back to you via email shortly.",
      },
    });
  } catch (error: any) {
    return res.status(500).json({
      success: false,
      message: error?.message ?? "Failed to create support ticket",
    });
  }
});

/**
 * PATCH /v1/support/tickets/:id/close
 * Close an active support ticket
 */
router.patch("/tickets/:id/close", optionalAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const ticket = await SupportTicketModel.findOneAndUpdate(
      { $or: [{ ticketNumber: id }, { pub_id: id }] },
      { $set: { status: "closed" } },
      { new: true }
    );

    if (!ticket) {
      return res.status(404).json({ success: false, message: "Ticket not found" });
    }

    return res.json({
      success: true,
      data: {
        ticketNumber: ticket.ticketNumber,
        pub_id: ticket.pub_id,
        status: ticket.status,
        message: "Support ticket closed successfully.",
      },
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error?.message ?? "Error closing ticket" });
  }
});

/**
 * GET /v1/support/tickets/:id
 * Lookup ticket status by ticket number or pub_id
 */
router.get("/tickets/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const ticket = await SupportTicketModel.findOne({
      $or: [{ ticketNumber: id }, { pub_id: id }],
    }).lean();

    if (!ticket) {
      return res.status(404).json({ success: false, message: "Ticket not found" });
    }

    return res.json({
      success: true,
      data: {
        ticketNumber: ticket.ticketNumber,
        pub_id: ticket.pub_id,
        subject: ticket.subject,
        status: ticket.status,
        priority: ticket.priority,
        createdAt: ticket.createdAt,
      },
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error?.message ?? "Error retrieving ticket" });
  }
});

/**
 * GET /v1/support/knowledge-docs
 * List all trained knowledge base documents
 */
router.get("/knowledge-docs", async (req, res) => {
  try {
    const docs = await KnowledgeDocModel.find().sort({ createdAt: -1 }).lean();
    return res.json({
      success: true,
      data: docs,
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error?.message ?? "Failed to fetch knowledge documents" });
  }
});

/**
 * POST /v1/support/knowledge-docs
 * Add / upload a new knowledge document for AI training
 */
router.post("/knowledge-docs", validate({ body: createKnowledgeDocSchema }), async (req, res) => {
  try {
    const { title, category, content, fileUrl, isActive } = req.body;
    const pub_id = `kdoc_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    // Write file physically to root /knowledge-documents directory
    const fileName = `${title.toLowerCase().replace(/[^a-z0-9]/g, "-")}.md`;
    const docsDir = path.resolve(process.cwd(), "knowledge-documents");
    if (!fs.existsSync(docsDir)) {
      fs.mkdirSync(docsDir, { recursive: true });
    }
    const physicalPath = path.join(docsDir, fileName);
    fs.writeFileSync(physicalPath, content, "utf-8");

    const doc = await KnowledgeDocModel.create({
      pub_id,
      title,
      category,
      content,
      fileUrl: `/knowledge-documents/${fileName}`,
      isActive: isActive ?? true,
    });

    // Auto-index document chunks to Pinecone Vector Store
    indexDocumentToPinecone(doc.pub_id, doc.title, doc.category, doc.content);

    return res.status(201).json({
      success: true,
      data: doc,
      message: `Knowledge document saved to root /knowledge-documents/${fileName} and trained into Bilva AI!`,
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error?.message ?? "Failed to add knowledge document" });
  }
});

/**
 * PUT /v1/support/knowledge-docs/:id
 * Update an existing knowledge document
 */
router.put("/knowledge-docs/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;

    const doc = await KnowledgeDocModel.findOneAndUpdate(
      { $or: [{ _id: id }, { pub_id: id }] },
      { $set: updates },
      { new: true }
    );

    if (!doc) {
      return res.status(404).json({ success: false, message: "Document not found" });
    }

    return res.json({
      success: true,
      data: doc,
      message: "Knowledge document updated successfully!",
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error?.message ?? "Failed to update knowledge document" });
  }
});

/**
 * DELETE /v1/support/knowledge-docs/:id
 * Delete a knowledge document
 */
router.delete("/knowledge-docs/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const doc = await KnowledgeDocModel.findOneAndDelete({ $or: [{ _id: id }, { pub_id: id }] });

    if (!doc) {
      return res.status(404).json({ success: false, message: "Document not found" });
    }

    return res.json({
      success: true,
      message: "Knowledge document deleted successfully",
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error?.message ?? "Failed to delete knowledge document" });
  }
});

export const supportRouter = router;
