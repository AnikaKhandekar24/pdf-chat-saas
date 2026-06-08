export type PdfDocument = {
  id: string;
  name: string;
  size: number;
  pages: number;
  uploadedAt: string;
  text: string;
  summary: string;
};

export type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

export type ChatAnswer = {
  answer: string;
  citations: string[];
  source: "openai" | "local";
};
