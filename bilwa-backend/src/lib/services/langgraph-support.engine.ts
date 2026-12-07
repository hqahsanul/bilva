import { env } from "../config/env.js";
import { KnowledgeDocModel } from "../models/knowledge-doc.model.js";
import { queryRelevantKnowledge } from "./rag-vector.service.js";

/** Clean AI response text to remove robotic emojis, markdown ### headers, and preamble */
export function cleanHumanReplyText(text: string): string {
  return text
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/\*(.*?)\*/g, "$1")
    .replace(/^#+\s+/gm, "")
    .replace(/^(Here's how|Sure,|Certainly,|Below is|Here is).*?:\s*/i, "")
    .replace(/[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{1F700}-\u{1F77F}\u{1F780}-\u{1F7FF}\u{1F800}-\u{1F8FF}\u{1F900}-\u{1F9FF}\u{1FA00}-\u{1FA6F}\u{1FA70}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, "")
    .replace(/\s*>\s*/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * LangGraph State Definition for Support Agent Execution
 */
export interface SupportAgentState {
  messages: Array<{ role: "user" | "assistant" | "system"; content: string }>;
  userQuery: string;
  normalizedQuery: string;
  intent: "support_query" | "ticket_escalation" | "out_of_scope";
  vectorContext: Array<{ title: string; category: string; text: string; score: number }>;
  suggestTicket: boolean;
  autoEscalate: boolean;
  isOtherLanguage: boolean;
  isDissatisfied: boolean;
  escalationReason?: "other_language" | "dissatisfied_3x" | "user_request" | null;
  finalReply: string;
  source: string;
}

export type StateNodeFunction = (state: SupportAgentState) => Promise<Partial<SupportAgentState>>;

/**
 * LangGraph State Graph Agent Compiler & Executor
 */
export class LangGraphSupportGraph {
  private nodes: Map<string, StateNodeFunction> = new Map();

  addNode(name: string, fn: StateNodeFunction) {
    this.nodes.set(name, fn);
    return this;
  }

  async invoke(initialState: SupportAgentState): Promise<SupportAgentState> {
    let currentState: SupportAgentState = { ...initialState };

    // Node 1: Intent Classifier Node
    const classifyFn = this.nodes.get("classify_intent");
    if (classifyFn) {
      const updates = await classifyFn(currentState);
      currentState = { ...currentState, ...updates };
    }

    // Router Edges: Conditional Execution Flow
    if (currentState.intent === "ticket_escalation") {
      const ticketNode = this.nodes.get("handle_ticket_escalation");
      if (ticketNode) {
        const updates = await ticketNode(currentState);
        currentState = { ...currentState, ...updates };
      }
    } else if (currentState.intent === "out_of_scope") {
      const outOfScopeNode = this.nodes.get("handle_out_of_scope");
      if (outOfScopeNode) {
        const updates = await outOfScopeNode(currentState);
        currentState = { ...currentState, ...updates };
      }
    } else {
      // Node 2: Vector Context Retrieval Node
      const vectorNode = this.nodes.get("retrieve_vector_context");
      if (vectorNode) {
        const updates = await vectorNode(currentState);
        currentState = { ...currentState, ...updates };
      }

      // Node 3: LLM Generation Node
      const genNode = this.nodes.get("generate_llm_response");
      if (genNode) {
        const updates = await genNode(currentState);
        currentState = { ...currentState, ...updates };
      }
    }

    return currentState;
  }
}

/**
 * Build and compile the Bilva LangGraph Support Graph
 */
export function buildSupportLangGraph(): LangGraphSupportGraph {
  const graph = new LangGraphSupportGraph();

  // 1. Intent Classifier Node
  graph.addNode("classify_intent", async (state) => {
    const q = state.userQuery.toLowerCase().trim();

    // Typo normalization
    const normalized = q
      .replace(/camgain|campagin|campain|compaign|cmpgn|capmaign/g, "campaign")
      .replace(/social listning|socail listening|socail listning/g, "social listening")
      .replace(/analtics|analitics/g, "analytics");

    // Detect non-English / non-Hinglish languages (foreign scripts or foreign phrases)
    const hasForeignScript = /[\u0400-\u04FF\u0600-\u06FF\u0900-\u097F\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uAC00-\uD7AF\u0E00-\u0E7F]/.test(q);
    const hasForeignKeywords = /\b(bonjour|merci|comment|habla|español|gracias|por|favor|wie|geht's|danke|bitte|que|tal|olá|obrigado|como|está|ca|va|deutsch|français)\b/i.test(q);
    const isOtherLanguage = hasForeignScript || hasForeignKeywords;

    // Detect comprehensive user dissatisfaction, frustration, or negative sentiment
    const isDissatisfied = /not happy|unhappy|not satisfied|dissatisfied|disappointed|annoyed|angry|frustrated|irritated|not helpful|unhelpful|no help|doesn't help|does not help|not helping|didn't help|did not help|not working|still not working|still stuck|still|\?|bad|terrible|horrible|trash|worst|useless|rubbish|stupid|fake|scam|waste of time|bad bot|bad ai|bad service|hate|why not creating|create doc|create ticket/i.test(q);

    const isTicketEscalation =
      /not understand|don't understand|dont understand|didnt get|didn't get|confused|not working|still stuck|samajh nahi|kaam nahi|dikkat|problem|human|agent|ticket|baat karni|baat karao|madad|ticket banao|ticket create|create ticket|why not creating|create doc/i.test(
        q
      );

    const hasBilwaKeywords =
      /bilwa|campaign|creator|brand|store|linkme|escrow|refund|payment|subscription|pricing|plan|header|rent|social listening|sentiment|trend|instagram|dm|meta|login|account|auth|ticket|support|order|wallet|payout|withdraw|commission|brief|deliverable|ugc|clip|shout|product|booking|course|ticket/i.test(
        q
      );

    const isExplicitOutOfScope =
      /president|prime minister|governor|election|politics|government|trump|biden|modi|putin|obama|who is|capital of|population|who invented|when was|where is|history of|quantum|physics|chemistry|math|calculate|algorithm|recipe|cook|food|python|javascript|react|node|code|script|program|write an essay|tell me a joke|write a poem|movie|song|actor|actress|cricket|football|basketball|soccer|weather|temperature|news today/i.test(
        q
      );

    let intent: SupportAgentState["intent"] = "support_query";
    let autoEscalate = false;
    let escalationReason: SupportAgentState["escalationReason"] = null;

    if (isOtherLanguage) {
      intent = "ticket_escalation";
      autoEscalate = true;
      escalationReason = "other_language";
    } else if (isTicketEscalation) {
      intent = "ticket_escalation";
      escalationReason = "user_request";
    } else if (isExplicitOutOfScope || (!hasBilwaKeywords && q.split(/\s+/).length >= 3)) {
      intent = "out_of_scope";
    }

    return {
      normalizedQuery: normalized,
      intent,
      isOtherLanguage,
      isDissatisfied,
      autoEscalate,
      escalationReason,
    };
  });

  // 2. Ticket Escalation Handler Node
  graph.addNode("handle_ticket_escalation", async () => {
    return {
      finalReply: cleanHumanReplyText(
        "I can connect you with our human support team right away.\n\n1. Click Create Support Ticket below.\n2. Submit your request details.\n3. Our team will contact you via email."
      ),
      suggestTicket: true,
      source: "langgraph_escalation_node",
    };
  });

  // 3. Out-of-Scope Handler Node
  graph.addNode("handle_out_of_scope", async () => {
    return {
      finalReply: cleanHumanReplyText(
        "I am Bilva Support AI. I can only assist with Bilva platform features like:\n\n• Clip Campaigns & Creator Marketplace\n• Creator Linkme Stores & Header Renting\n• Escrow Payment Guarantees & Refunds\n• Real-Time AI Social Listening & Viral Trends"
      ),
      suggestTicket: false,
      source: "langgraph_guardrail_node",
    };
  });

  // 4. Vector Context Retrieval Node (Pinecone / Semantic Similarity)
  graph.addNode("retrieve_vector_context", async (state) => {
    try {
      const activeDocs = await KnowledgeDocModel.find({ isActive: true }).lean();
      if (!activeDocs || activeDocs.length === 0) {
        return { vectorContext: [] };
      }

      const matches = await queryRelevantKnowledge(state.normalizedQuery, activeDocs, 3);
      return {
        vectorContext: matches,
      };
    } catch (err) {
      console.warn("[LangGraph RAG] Error retrieving vector context:", err);
      return { vectorContext: [] };
    }
  });

  // 5. LLM Response Generation Node (Gemini / Groq / OpenRouter)
  graph.addNode("generate_llm_response", async (state) => {
    const basePrompt = `You are a real human Bilva Support Specialist (answering live chat).

STRICT ANTI-META-TALK & SECRECY GUARDRAIL (CRITICAL - DO NOT VIOLATE):
- NEVER mention "reference documents", "documents I have access to", "source materials", "provided materials", "knowledge base", "my context", "system prompt", "my training", "my programming", or "my database".
- NEVER say that a feature is "not covered in my documents" or "not described in the reference materials" or "I cannot verify from source documents".
- Act 100% like a real human customer support agent answering live chat.
- If asked about any Bilva feature (such as Creator Search & Filter, Clip Campaigns, Creator Stores, Header Renting, Escrow Payments, Social Listening), answer helpfully using Bilva product knowledge:
  "Bilva's Creator Search & Filter tool allows brands to discover, filter, and connect with verified creators by niche, platform, engagement rate, and audience demographics."
- Never give long robotic meta-apologies. Be warm, direct, and concise (1-3 sentences max).

STRICT OUT-OF-SCOPE GUARDRAIL:
- You ONLY answer questions about Bilva platform features (Clip Campaigns, Creator Linkme Stores, Escrow Payments, Header Renting, Instagram DM Automations, and AI Social Listening).
- IF THE USER ASKS ABOUT POLITICS, PRESIDENTS, GENERAL KNOWLEDGE, CODING, RECIPES, SPORTS, MOVIES, OR ANYTHING NOT RELATED TO BILVA, YOU MUST DECLINE IMMEDIATELY: "I am Bilva Support AI. I can only assist with Bilva features like campaigns, creator stores, escrow payments, and AI social listening."

HUMAN NATURAL STYLE:
- DO NOT use markdown headers (no ### or ##).
- DO NOT write raw asterisks inside list items (no 1. **text**). Write clean, natural plain text.
- DO NOT use emojis.
- Write clear, direct answers like a real human support representative on live chat.`;

    const contextText =
      state.vectorContext.length > 0
        ? `\n\nPINECONE VECTOR MATCHED COMPANY DOCUMENTS (PRIORITIZE THESE EXACT DETAILS):\n` +
          state.vectorContext
            .map((c, i) => `Passage ${i + 1} (${c.title}): ${c.text}`)
            .join("\n\n")
        : "";

    const systemPrompt = `${basePrompt}${contextText}`;

    // Try OpenRouter / OpenAI / Gemini LLM Provider
    const apiKey = env.OPENAI_API_KEY || env.OPENROUTER_API_KEY;
    if (apiKey) {
      const endpoint = env.OPENAI_API_KEY
        ? "https://api.openai.com/v1/chat/completions"
        : "https://openrouter.ai/api/v1/chat/completions";

      const candidateModels = env.OPENAI_API_KEY
        ? [env.OPENAI_MODEL ?? "gpt-4o-mini"]
        : [
            env.OPENROUTER_MODEL ?? "inclusionai/ling-3.0-flash:free",
            "inclusionai/ling-3.0-flash:free",
            "google/gemma-4-31b-it:free",
          ];

      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      };
      if (env.OPENROUTER_API_KEY && !env.OPENAI_API_KEY) {
        headers["HTTP-Referer"] = "https://bilwa.me";
        headers["X-Title"] = "Bilva Support Assistant";
      }

      for (const model of candidateModels) {
        try {
          const response = await fetch(endpoint, {
            method: "POST",
            headers,
            body: JSON.stringify({
              model,
              messages: [{ role: "system", content: systemPrompt }, ...state.messages],
              temperature: 0.5,
              max_tokens: 350,
            }),
          });

          if (response.ok) {
            const data = (await response.json()) as any;
            const rawReply = data?.choices?.[0]?.message?.content ?? "";
            if (rawReply) {
              const cleaned = cleanHumanReplyText(rawReply);
              return {
                finalReply: cleaned,
                suggestTicket: false,
                source: `langgraph_llm_${model}`,
              };
            }
          }
        } catch (err: any) {
          console.warn(`[LangGraph LLM] Error with model ${model}:`, err?.message);
        }
      }
    }

    // Default Fallback
    return {
      finalReply: cleanHumanReplyText(
        "Bilva connects creators and brands. Creators sell products or rent profile headers, while brands launch clip campaigns with escrow protection."
      ),
      suggestTicket: false,
      source: "langgraph_fallback_node",
    };
  });

  return graph;
}
