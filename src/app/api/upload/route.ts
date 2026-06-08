import path from "node:path";
import { pathToFileURL } from "node:url";
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { PDFParse } from "pdf-parse";
import { saveDocument } from "@/lib/store";
import { summarizeText } from "@/lib/rag";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const formData = await request.formData();
  const file = formData.get("file");

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Upload a PDF file." }, { status: 400 });
  }

  if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
    return NextResponse.json({ error: "Only PDF uploads are supported." }, { status: 400 });
  }

  if (file.size > 12 * 1024 * 1024) {
    return NextResponse.json({ error: "PDF must be smaller than 12 MB." }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  PDFParse.setWorker(
    pathToFileURL(
      path.join(process.cwd(), "node_modules/pdf-parse/dist/pdf-parse/web/pdf.worker.mjs"),
    ).toString(),
  );
  const parser = new PDFParse({ data: buffer });
  let result: Awaited<ReturnType<PDFParse["getText"]>>;

  try {
    result = await parser.getText();
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? `Could not read this PDF: ${error.message}`
            : "Could not read this PDF.",
      },
      { status: 422 },
    );
  } finally {
    await parser.destroy();
  }

  const text = result.text.replace(/\u0000/g, "").trim();

  if (!text) {
    return NextResponse.json(
      { error: "No selectable text could be extracted from this PDF." },
      { status: 422 },
    );
  }

  const document = {
    id: randomUUID(),
    name: file.name,
    size: file.size,
    pages: result.total ?? 1,
    uploadedAt: new Date().toISOString(),
    text,
    summary: summarizeText(text),
  };

  try {
    await saveDocument(document);
  } catch {
    // Serverless hosts may not allow writing beside the app bundle.
    // The browser still receives and stores the extracted document text.
  }

  return NextResponse.json({ document });
}
