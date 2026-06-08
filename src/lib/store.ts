import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { PdfDocument } from "./types";

const dataDir = path.join(process.cwd(), ".pdf-chat-data");
const docsFile = path.join(dataDir, "documents.json");

async function ensureDataDir() {
  await mkdir(dataDir, { recursive: true });
}

export async function getDocuments(): Promise<PdfDocument[]> {
  await ensureDataDir();

  try {
    const raw = await readFile(docsFile, "utf8");
    return JSON.parse(raw) as PdfDocument[];
  } catch {
    return [];
  }
}

export async function saveDocument(document: PdfDocument) {
  const documents = await getDocuments();
  documents.unshift(document);
  await writeDocuments(documents);
}

export async function writeDocuments(documents: PdfDocument[]) {
  await ensureDataDir();
  await writeFile(docsFile, JSON.stringify(documents, null, 2), "utf8");
}

export async function getDocument(id: string) {
  const documents = await getDocuments();
  return documents.find((document) => document.id === id);
}

export function publicDocument(document: PdfDocument) {
  return {
    id: document.id,
    name: document.name,
    size: document.size,
    pages: document.pages,
    uploadedAt: document.uploadedAt,
    summary: document.summary,
  };
}
