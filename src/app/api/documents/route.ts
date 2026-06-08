import { NextResponse } from "next/server";
import { getDocuments, publicDocument } from "@/lib/store";

export const runtime = "nodejs";

export async function GET() {
  const documents = await getDocuments();
  return NextResponse.json({ documents: documents.map(publicDocument) });
}
