"use client";

import Image from "next/image";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import type { ChatMessage } from "@/lib/types";

type PublicDocument = {
  id: string;
  name: string;
  size: number;
  pages: number;
  uploadedAt: string;
  summary: string;
  text: string;
};

type UiMessage = ChatMessage & {
  citations?: string[];
  source?: "openai" | "local";
};

function formatBytes(bytes: number) {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }

  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export default function Home() {
  const [documents, setDocuments] = useState<PublicDocument[]>([]);
  const [selectedDocumentId, setSelectedDocumentId] = useState<string>("all");
  const [messages, setMessages] = useState<UiMessage[]>([
    {
      role: "assistant",
      content:
        "Upload a PDF and ask me anything about it. I can summarize, compare sections, find facts, and cite where I found the answer.",
    },
  ]);
  const [question, setQuestion] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [notice, setNotice] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    async function loadDocuments() {
      const saved = window.localStorage.getItem("documind.documents");
      if (saved) {
        setDocuments(JSON.parse(saved) as PublicDocument[]);
        return;
      }

      const response = await fetch("/api/documents");
      const data = (await response.json()) as { documents: PublicDocument[] };
      setDocuments(data.documents);
    }

    loadDocuments();
  }, []);

  useEffect(() => {
    window.localStorage.setItem("documind.documents", JSON.stringify(documents));
  }, [documents]);

  const selectedDocument = useMemo(
    () => documents.find((document) => document.id === selectedDocumentId),
    [documents, selectedDocumentId],
  );

  const totalPages = documents.reduce((total, document) => total + document.pages, 0);
  const totalStorage = documents.reduce((total, document) => total + document.size, 0);

  async function uploadFile(file: File) {
    setNotice("");
    setIsUploading(true);

    const formData = new FormData();
    formData.append("file", file);

    try {
      const response = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error ?? "Upload failed.");
      }

      setDocuments((current) => [data.document, ...current]);
      setSelectedDocumentId(data.document.id);
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          content: `I indexed "${data.document.name}". Ask for a summary, key findings, risks, action items, or any specific detail inside it.`,
        },
      ]);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Upload failed.");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  async function handleChat(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmed = question.trim();
    if (!trimmed || isThinking) {
      return;
    }

    setQuestion("");
    setNotice("");
    setIsThinking(true);

    const nextMessages: UiMessage[] = [...messages, { role: "user", content: trimmed }];
    setMessages(nextMessages);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: trimmed,
          documentId: selectedDocumentId === "all" ? undefined : selectedDocumentId,
          documents,
          history: nextMessages
            .filter((message) => message.role === "user" || message.role === "assistant")
            .slice(-8),
        }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error ?? "Chat failed.");
      }

      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          content: data.answer,
          citations: data.citations,
          source: data.source,
        },
      ]);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Something went wrong.");
      setMessages((current) => current.filter((message) => message !== nextMessages.at(-1)));
    } finally {
      setIsThinking(false);
    }
  }

  return (
    <main className="min-h-screen overflow-hidden bg-[#060712] text-white">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_top_left,#7557ff55,transparent_32%),radial-gradient(circle_at_80%_10%,#10b98133,transparent_30%),linear-gradient(180deg,#090b1a_0%,#050611_60%,#04050c_100%)]" />
      <section className="relative mx-auto flex w-full max-w-7xl flex-col gap-8 px-5 py-6 sm:px-8 lg:px-10">
        <nav className="flex items-center justify-between rounded-3xl border border-white/10 bg-white/5 px-5 py-4 shadow-2xl shadow-black/30 backdrop-blur">
          <div className="flex items-center gap-3">
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-white/95 p-1 shadow-lg shadow-emerald-950/20">
              <Image
                src="/documind-logo.svg"
                alt="DocuMind logo"
                width={40}
                height={40}
                priority
              />
            </div>
            <div>
              <p className="text-lg font-bold">DocuMind</p>
              <p className="text-xs text-slate-400">PDF intelligence workspace</p>
            </div>
          </div>
          <div className="hidden items-center gap-6 text-sm text-slate-300 md:flex">
            <a href="#workspace" className="hover:text-white">
              Workspace
            </a>
            <a href="#pricing" className="hover:text-white">
              Pricing
            </a>
            <a href="#security" className="hover:text-white">
              Security
            </a>
          </div>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="rounded-full bg-white px-5 py-2 text-sm font-bold text-[#080915] transition hover:bg-emerald-200"
          >
            Upload PDF
          </button>
        </nav>

        <header className="grid gap-8 py-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
          <div className="space-y-7">
            <div className="inline-flex rounded-full border border-emerald-300/20 bg-emerald-300/10 px-4 py-2 text-sm font-medium text-emerald-100">
              SaaS MVP: upload PDFs, retrieve answers, cite sources
            </div>
            <div className="space-y-5">
              <h1 className="max-w-4xl text-5xl font-black tracking-tight text-white sm:text-6xl lg:text-7xl">
                Chat with every PDF in your knowledge base.
              </h1>
              <p className="max-w-2xl text-lg leading-8 text-slate-300">
                DocuMind turns reports, contracts, papers, and handbooks into an
                AI research desk. Upload documents, ask natural questions, and get
                grounded answers with citations in seconds.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <button
                onClick={() => fileInputRef.current?.click()}
                className="rounded-2xl bg-emerald-300 px-7 py-4 text-base font-black text-emerald-950 shadow-xl shadow-emerald-950/30 transition hover:-translate-y-0.5 hover:bg-emerald-200"
              >
                Upload your first PDF
              </button>
              <a
                href="#workspace"
                className="rounded-2xl border border-white/15 bg-white/5 px-7 py-4 text-center text-base font-bold text-white transition hover:bg-white/10"
              >
                Open dashboard
              </a>
            </div>
          </div>

          <div className="rounded-[2rem] border border-white/10 bg-white/10 p-5 shadow-2xl shadow-black/40 backdrop-blur">
            <div className="rounded-[1.5rem] bg-[#0b1020] p-5">
              <div className="mb-5 flex items-center justify-between">
                <p className="font-bold">Live knowledge base</p>
                <span className="rounded-full bg-emerald-300/15 px-3 py-1 text-xs font-semibold text-emerald-200">
                  {documents.length ? "Indexed" : "Ready"}
                </span>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <Stat label="PDFs" value={documents.length.toString()} />
                <Stat label="Pages" value={totalPages.toString()} />
                <Stat label="Storage" value={formatBytes(totalStorage)} />
              </div>
              <div className="mt-5 rounded-2xl border border-dashed border-white/15 bg-white/[0.03] p-5 text-sm leading-6 text-slate-300">
                {selectedDocument ? (
                  <>
                    <p className="mb-2 font-bold text-white">{selectedDocument.name}</p>
                    {selectedDocument.summary}
                  </>
                ) : (
                  "No PDFs uploaded yet. Add one and this panel becomes your live document brief."
                )}
              </div>
            </div>
          </div>
        </header>

        <section
          id="workspace"
          className="grid gap-6 rounded-[2rem] border border-white/10 bg-white/[0.06] p-4 shadow-2xl shadow-black/30 backdrop-blur lg:grid-cols-[360px_1fr]"
        >
          <aside className="space-y-4">
            <div className="rounded-[1.5rem] border border-white/10 bg-[#0b1020]/90 p-5">
              <p className="text-sm font-bold uppercase tracking-[0.25em] text-emerald-200">
                Upload center
              </p>
              <label className="mt-4 flex cursor-pointer flex-col items-center justify-center rounded-3xl border border-dashed border-white/20 bg-white/[0.04] px-5 py-10 text-center transition hover:border-emerald-200/60 hover:bg-emerald-200/5">
                <span className="text-4xl">+</span>
                <span className="mt-3 text-lg font-black">Drop in a PDF</span>
                <span className="mt-2 text-sm text-slate-400">
                  Up to 12 MB. Text-based PDFs work best.
                </span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/pdf,.pdf"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) {
                      uploadFile(file);
                    }
                  }}
                />
              </label>
              {isUploading ? (
                <p className="mt-3 text-sm font-semibold text-emerald-200">
                  Extracting and indexing your PDF...
                </p>
              ) : null}
              {notice ? (
                <p className="mt-3 rounded-2xl bg-rose-400/10 px-4 py-3 text-sm text-rose-100">
                  {notice}
                </p>
              ) : null}
            </div>

            <div className="rounded-[1.5rem] border border-white/10 bg-[#0b1020]/90 p-5">
              <div className="mb-4 flex items-center justify-between">
                <p className="font-black">Documents</p>
                <span className="text-sm text-slate-400">{documents.length} total</span>
              </div>
              <button
                onClick={() => setSelectedDocumentId("all")}
                className={`mb-3 w-full rounded-2xl px-4 py-3 text-left text-sm font-bold transition ${
                  selectedDocumentId === "all"
                    ? "bg-emerald-300 text-emerald-950"
                    : "bg-white/5 text-slate-200 hover:bg-white/10"
                }`}
              >
                Chat across all PDFs
              </button>
              <div className="max-h-[430px] space-y-3 overflow-auto pr-1">
                {documents.map((document) => (
                  <button
                    key={document.id}
                    onClick={() => setSelectedDocumentId(document.id)}
                    className={`w-full rounded-2xl border p-4 text-left transition ${
                      selectedDocumentId === document.id
                        ? "border-emerald-200 bg-emerald-200/10"
                        : "border-white/10 bg-white/[0.03] hover:bg-white/[0.07]"
                    }`}
                  >
                    <p className="line-clamp-1 font-bold text-white">{document.name}</p>
                    <p className="mt-2 text-xs text-slate-400">
                      {document.pages} pages - {formatBytes(document.size)}
                    </p>
                    <p className="mt-3 line-clamp-3 text-sm leading-6 text-slate-300">
                      {document.summary}
                    </p>
                  </button>
                ))}
                {!documents.length ? (
                  <p className="rounded-2xl bg-white/[0.03] p-4 text-sm leading-6 text-slate-400">
                    Your uploaded PDFs will appear here with summaries and page counts.
                  </p>
                ) : null}
              </div>
            </div>
          </aside>

          <section className="flex min-h-[720px] flex-col rounded-[1.5rem] border border-white/10 bg-[#f8fafc] text-slate-950">
            <div className="border-b border-slate-200 p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-bold uppercase tracking-[0.25em] text-indigo-600">
                    AI chat
                  </p>
                  <h2 className="mt-1 text-2xl font-black">
                    {selectedDocument ? selectedDocument.name : "All documents"}
                  </h2>
                </div>
                <div className="rounded-full bg-slate-100 px-4 py-2 text-sm font-bold text-slate-600">
                  {documents.length ? "Retrieval ready" : "Waiting for upload"}
                </div>
              </div>
            </div>

            <div className="flex-1 space-y-4 overflow-auto p-5">
              {messages.map((message, index) => (
                <div
                  key={`${message.role}-${index}`}
                  className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[85%] rounded-3xl px-5 py-4 shadow-sm ${
                      message.role === "user"
                        ? "bg-indigo-600 text-white"
                        : "border border-slate-200 bg-white text-slate-800"
                    }`}
                  >
                    <p className="whitespace-pre-wrap text-sm leading-7">{message.content}</p>
                    {message.citations?.length ? (
                      <div className="mt-4 flex flex-wrap gap-2">
                        {message.citations.map((citation) => (
                          <span
                            key={citation}
                            className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700"
                          >
                            {citation}
                          </span>
                        ))}
                      </div>
                    ) : null}
                    {message.source ? (
                      <p className="mt-3 text-xs font-bold uppercase tracking-[0.2em] text-slate-400">
                        {message.source === "openai" ? "OpenAI answer" : "Local retrieval answer"}
                      </p>
                    ) : null}
                  </div>
                </div>
              ))}
              {isThinking ? (
                <div className="w-fit rounded-3xl border border-slate-200 bg-white px-5 py-4 text-sm font-bold text-slate-500 shadow-sm">
                  Searching your PDFs...
                </div>
              ) : null}
            </div>

            <form onSubmit={handleChat} className="border-t border-slate-200 p-5">
              <div className="flex flex-col gap-3 rounded-3xl border border-slate-200 bg-white p-3 shadow-lg shadow-slate-200/60 sm:flex-row">
                <input
                  value={question}
                  onChange={(event) => setQuestion(event.target.value)}
                  placeholder={
                    documents.length
                      ? "Ask: What are the key takeaways?"
                      : "Upload a PDF to start chatting"
                  }
                  disabled={!documents.length}
                  className="min-h-12 flex-1 rounded-2xl px-4 text-sm outline-none disabled:cursor-not-allowed disabled:text-slate-400"
                />
                <button
                  disabled={!documents.length || isThinking}
                  className="rounded-2xl bg-slate-950 px-6 py-3 text-sm font-black text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                >
                  Ask AI
                </button>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                {["Summarize this PDF", "List action items", "Find risks and deadlines"].map(
                  (prompt) => (
                    <button
                      type="button"
                      key={prompt}
                      disabled={!documents.length}
                      onClick={() => setQuestion(prompt)}
                      className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-left text-sm font-bold text-slate-600 transition hover:border-indigo-200 hover:bg-indigo-50 disabled:cursor-not-allowed disabled:text-slate-300"
                    >
                      {prompt}
                    </button>
                  ),
                )}
              </div>
            </form>
          </section>
        </section>

        <section
          id="pricing"
          className="grid gap-4 pb-12 text-slate-200 md:grid-cols-3"
        >
          <Feature title="Private by default" text="Uploaded text is stored locally in this MVP, with no external AI call unless an OpenAI key is configured." />
          <Feature title="Grounded answers" text="Questions are matched against PDF chunks and responses include source sections for fast review." />
          <Feature title="SaaS-ready shell" text="The landing page, metrics, plans, and dashboard structure are ready for auth, billing, and teams." />
        </section>

        <section id="security" className="pb-10 text-center text-sm text-slate-500">
          Built as a complete local MVP. Add `OPENAI_API_KEY` to `.env.local` for
          model-generated answers; without it, local retrieval mode remains active.
        </section>
      </section>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white/[0.06] p-4">
      <p className="text-2xl font-black text-white">{value}</p>
      <p className="mt-1 text-xs font-bold uppercase tracking-[0.2em] text-slate-500">
        {label}
      </p>
    </div>
  );
}

function Feature({ title, text }: { title: string; text: string }) {
  return (
    <div className="rounded-3xl border border-white/10 bg-white/[0.05] p-6">
      <h3 className="text-lg font-black text-white">{title}</h3>
      <p className="mt-3 text-sm leading-6 text-slate-400">{text}</p>
    </div>
  );
}
