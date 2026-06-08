import { NextResponse } from "next/server";
import { answerQuestion } from "@/lib/rag";
import { getDocument, getDocuments } from "@/lib/store";
import type { ChatMessage, PdfDocument } from "@/lib/types";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const body = (await request.json()) as {
    question?: string;
    documentId?: string;
    documents?: PdfDocument[];
    history?: ChatMessage[];
  };

  const question = body.question?.trim();
  if (!question) {
    return NextResponse.json({ error: "Ask a question first." }, { status: 400 });
  }

  let documents: PdfDocument[];
  if (body.documents?.length) {
    documents = body.documentId
      ? body.documents.filter((document) => document.id === body.documentId)
      : body.documents;
  } else if (body.documentId) {
    const document = await getDocument(body.documentId);
    documents = document ? [document] : [];
  } else {
    documents = await getDocuments();
  }

  if (!documents.length) {
    return NextResponse.json({ error: "Upload a PDF before chatting." }, { status: 400 });
  }

  const result = await answerQuestion(question, documents, body.history ?? []);
  return NextResponse.json(result);
}
