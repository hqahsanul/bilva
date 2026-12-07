import { Pinecone } from "@pinecone-database/pinecone";
import { env } from "../config/env.js";

let pineconeInstance: Pinecone | null = null;

function getPinecone(): Pinecone | null {
  const apiKey = process.env.PINECONE_API_KEY || (env as any).PINECONE_API_KEY;
  if (!apiKey) return null;

  if (!pineconeInstance) {
    pineconeInstance = new Pinecone({ apiKey });
  }
  return pineconeInstance;
}

let isIndexVerified = false;

/**
 * Auto-creates Pinecone vector index on user's Pinecone cloud if it does not exist yet
 */
async function ensurePineconeIndexExists(pc: Pinecone, indexName: string) {
  if (isIndexVerified) return;
  try {
    const existing = await pc.listIndexes();
    const indexExists = existing.indexes?.some((idx: any) => idx.name === indexName);

    if (!indexExists) {
      console.log(`[Pinecone SDK] Creating index "${indexName}" on Pinecone cloud (AWS us-east-1)...`);
      await pc.createIndex({
        name: indexName,
        dimension: 1536,
        metric: "cosine",
        spec: {
          serverless: {
            cloud: "aws",
            region: "us-east-1",
          },
        },
        waitUntilReady: true,
      });
      console.log(`[Pinecone SDK] Index "${indexName}" created successfully on Pinecone cloud!`);
    }
    isIndexVerified = true;
  } catch (err: any) {
    console.warn("[Pinecone SDK] Index auto-creation check:", err?.message);
  }
}

interface VectorChunkMetadata {
  docId: string;
  title: string;
  category: string;
  text: string;
  chunkIndex: number;
}

interface RelevantChunk {
  score: number;
  title: string;
  category: string;
  text: string;
}

/**
 * Split text into semantic passages of ~250-300 words with overlapping context
 */
export function chunkText(text: string, chunkSize = 300, overlap = 50): string[] {
  const words = text.trim().split(/\s+/);
  if (words.length <= chunkSize) return [text.trim()];

  const chunks: string[] = [];
  let i = 0;
  while (i < words.length) {
    const chunk = words.slice(i, i + chunkSize).join(" ");
    chunks.push(chunk);
    i += chunkSize - overlap;
  }
  return chunks;
}

/**
 * Generate a 1536-dimensional embedding vector.
 * Uses OpenAI / OpenRouter embedding API if available, or normalized term-vector hash fallback.
 */
export async function generateEmbedding(text: string): Promise<number[]> {
  const apiKey = env.OPENAI_API_KEY || env.OPENROUTER_API_KEY;

  if (apiKey) {
    try {
      const endpoint = env.OPENAI_API_KEY
        ? "https://api.openai.com/v1/embeddings"
        : "https://openrouter.ai/api/v1/embeddings";

      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: "text-embedding-3-small",
          input: text,
        }),
      });

      if (res.ok) {
        const data = (await res.json()) as any;
        const vector = data?.data?.[0]?.embedding;
        if (Array.isArray(vector) && vector.length > 0) {
          return vector;
        }
      }
    } catch (err: any) {
      console.warn("[RAG Embedding] API embedding failed, using term vector hash fallback:", err?.message);
    }
  }

  // Fallback 1536-dimensional term hash vector generator
  const dimensions = 1536;
  const vector = new Array(dimensions).fill(0);
  const words = text.toLowerCase().replace(/[^a-z0-9 ]/g, "").split(/\s+/);
  
  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    let hash = 0;
    for (let j = 0; j < word.length; j++) {
      hash = (hash << 5) - hash + word.charCodeAt(j);
      hash |= 0;
    }
    const idx = Math.abs(hash) % dimensions;
    vector[idx] += 1;
  }

  const magnitude = Math.sqrt(vector.reduce((sum, val) => sum + val * val, 0)) || 1;
  return vector.map((val) => val / magnitude);
}

/**
 * Index document into Pinecone Vector Store using official @pinecone-database/pinecone SDK
 */
export async function indexDocumentToPinecone(
  docId: string,
  title: string,
  category: string,
  content: string
): Promise<boolean> {
  const pc = getPinecone();
  if (!pc) {
    console.log("[Pinecone RAG] PINECONE_API_KEY is not set in .env.development. Add PINECONE_API_KEY to sync vectors directly to your Pinecone dashboard.");
    return false;
  }

  const indexName = process.env.PINECONE_INDEX || "bilwa-knowledge";
  await ensurePineconeIndexExists(pc, indexName);

  const chunks = chunkText(content);
  console.log(`[Pinecone RAG] Indexing "${title}" (${chunks.length} chunks) to Pinecone index "${indexName}"...`);

  const vectorsToUpsert = [];
  for (let idx = 0; idx < chunks.length; idx++) {
    const chunkTextContent = chunks[idx];
    const vectorValues = await generateEmbedding(chunkTextContent);

    vectorsToUpsert.push({
      id: `${docId}_chunk_${idx}`,
      values: vectorValues,
      metadata: {
        docId,
        title,
        category,
        text: chunkTextContent,
        chunkIndex: idx,
      } as any,
    });
  }

  try {
    const index = pc.index(indexName);
    if (vectorsToUpsert.length > 0) {
      try {
        await index.upsert(vectorsToUpsert as any);
      } catch (err: any) {
        await (index as any).upsert({ records: vectorsToUpsert });
      }
      console.log(`[Pinecone SDK] Successfully upserted ${vectorsToUpsert.length} vector chunks to Pinecone index "${indexName}"!`);
    }
    return false;
  } catch (err: any) {
    console.warn("[Pinecone SDK] Upsert error:", err?.message);
    return false;
  }
}

/**
 * Perform Semantic Vector Search against Pinecone SDK or Mongo vector fallback
 */
export async function queryRelevantKnowledge(
  userQuery: string,
  activeDocs: Array<{ title: string; category: string; content: string; pub_id: string }>,
  topK = 3
): Promise<RelevantChunk[]> {
  const pc = getPinecone();
  const indexName = process.env.PINECONE_INDEX || "bilwa-knowledge";
  const queryVector = await generateEmbedding(userQuery);

  if (pc) {
    try {
      await ensurePineconeIndexExists(pc, indexName);
      const index = pc.index(indexName);
      const queryResponse = await index.query({
        vector: queryVector,
        topK,
        includeMetadata: true,
      });

      const matches = queryResponse.matches ?? [];
      if (Array.isArray(matches) && matches.length > 0) {
        return matches.map((m: any) => ({
          score: m.score ?? 0,
          title: m.metadata?.title ?? "Document",
          category: m.metadata?.category ?? "general",
          text: m.metadata?.text ?? "",
        }));
      }
    } catch (err: any) {
      console.warn("[Pinecone SDK] Vector query error:", err?.message);
    }
  }

  // Cosine Similarity fallback across active docs in MongoDB
  const allChunks: Array<{ title: string; category: string; text: string; vector: number[] }> = [];

  for (const doc of activeDocs) {
    const chunks = chunkText(doc.content);
    for (const chunk of chunks) {
      const vec = await generateEmbedding(chunk);
      allChunks.push({
        title: doc.title,
        category: doc.category,
        text: chunk,
        vector: vec,
      });
    }
  }

  const scored = allChunks.map((c) => {
    let dotProduct = 0;
    for (let i = 0; i < Math.min(queryVector.length, c.vector.length); i++) {
      dotProduct += queryVector[i] * c.vector[i];
    }
    return {
      score: dotProduct,
      title: c.title,
      category: c.category,
      text: c.text,
    };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, topK);
}
