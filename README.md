# DocuMind - AI PDF Chatbot SaaS

Upload PDFs, extract their text, and chat with the uploaded knowledge base through a polished SaaS dashboard.

## Features

- PDF upload with server-side text extraction
- Browser localStorage document cache for live serverless deployments
- Local development document backup in `.pdf-chat-data/documents.json`
- Chat across all PDFs or one selected PDF
- Retrieval-based answers with citations
- Optional OpenAI answers when `OPENAI_API_KEY` is configured
- SaaS landing page, metrics, upload center, document library, and chat workspace

## Run Locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Optional AI Configuration

Create `.env.local`:

```bash
OPENAI_API_KEY=your_key_here
OPENAI_MODEL=gpt-4o-mini
```

Without an OpenAI key, the app still works in local retrieval mode and cites the best PDF sections it finds.

## Verify

```bash
npm run lint
npm run build
```
