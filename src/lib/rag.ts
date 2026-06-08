import OpenAI from "openai";
import type { ChatAnswer, ChatMessage, PdfDocument } from "./types";

type ScoredChunk = {
  text: string;
  score: number;
  citation: string;
};

const stopWords = new Set([
  "about",
  "after",
  "again",
  "also",
  "because",
  "before",
  "could",
  "from",
  "have",
  "into",
  "that",
  "their",
  "there",
  "this",
  "what",
  "when",
  "where",
  "which",
  "with",
  "would",
  "your",
]);

export function summarizeText(text: string) {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (!cleaned) {
    return "No readable text was extracted from this PDF.";
  }

  const sentences = cleaned.split(/(?<=[.!?])\s+/).filter(Boolean);
  return sentences.slice(0, 2).join(" ").slice(0, 360);
}

export function tokenize(input: string) {
  return input
    .toLowerCase()
    .match(/[a-z0-9]{3,}/g)
    ?.filter((token) => !stopWords.has(token)) ?? [];
}

function chunkText(document: PdfDocument) {
  const clean = document.text.replace(/\s+/g, " ").trim();
  const chunks: ScoredChunk[] = [];
  const size = 900;
  const overlap = 160;

  for (let index = 0; index < clean.length; index += size - overlap) {
    const text = clean.slice(index, index + size);
    if (text.trim().length > 60) {
      chunks.push({
        text,
        score: 0,
        citation: `${document.name}, section ${chunks.length + 1}`,
      });
    }
  }

  return chunks;
}

export function retrieveContext(question: string, documents: PdfDocument[]) {
  const queryTokens = tokenize(question);
  const chunks = documents.flatMap(chunkText);

  return chunks
    .map((chunk) => {
      const haystack = tokenize(chunk.text);
      const score = queryTokens.reduce(
        (total, token) => total + haystack.filter((word) => word === token).length,
        0,
      );

      return { ...chunk, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);
}

export async function answerQuestion(
  question: string,
  documents: PdfDocument[],
  history: ChatMessage[],
): Promise<ChatAnswer> {
  const context = retrieveContext(question, documents);
  const usefulContext = context.filter((chunk) => chunk.score > 0);
  const selectedContext = usefulContext.length ? usefulContext : context.slice(0, 3);
  const citations = selectedContext.map((chunk) => chunk.citation);

  if (process.env.OPENAI_API_KEY && selectedContext.length) {
    try {
      const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
      const response = await client.chat.completions.create({
        model: process.env.OPENAI_MODEL ?? "gpt-4o-mini",
        temperature: 0.2,
        messages: [
          {
            role: "system",
            content:
              "You are an AI PDF research assistant. Answer only from the supplied PDF context. If the answer is not present, say what is missing and suggest a better question.",
          },
          ...history.slice(-6),
          {
            role: "user",
            content: `Question: ${question}\n\nPDF context:\n${selectedContext
              .map((chunk, index) => `[${index + 1}] ${chunk.citation}\n${chunk.text}`)
              .join("\n\n")}`,
          },
        ],
      });

      return {
        answer:
          response.choices[0]?.message.content?.trim() ??
          "I could not produce an answer from the PDF context.",
        citations,
        source: "openai",
      };
    } catch {
      // Fall through to local retrieval so the app remains usable in demo mode.
    }
  }

  if (!selectedContext.length) {
    return {
      answer: "Upload a PDF first, then ask a question about its contents.",
      citations: [],
      source: "local",
    };
  }

  const joined = selectedContext
    .map((chunk) => chunk.text.trim())
    .join("\n\n")
    .slice(0, 1400);

  return {
    answer: `Based on the uploaded PDF, the most relevant material I found is:\n\n${joined}\n\nAsk a more specific follow-up and I will narrow this down further.`,
    citations,
    source: "local",
  };
}
