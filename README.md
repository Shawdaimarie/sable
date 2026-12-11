# Sable

A quiet, streaming chat app in the spirit of ChatGPT, Claude, and Grok. Replies come from Grok through the Vercel AI SDK.

This project runs on TanStack Start (React 19, Vite, Tailwind CSS 4) rather than Next.js. The app builder deploys that stack to Vercel, and the chat UI stays a client-side experience: history, theme, and instructions live in `localStorage`. The API key never reaches the browser.

## Features

- Streaming replies with a thinking state and stop control
- Markdown, tables, and syntax-highlighted code blocks
- Conversation history on this device, plus new chat
- Dark by default, with a light theme
- Custom system prompt
- Image attachments (vision)
- Voice input via the Web Speech API, when the browser supports it
- Export a chat as Markdown
- Layout that works on a phone and a laptop

## Environment

| Variable | Where | Purpose |
| --- | --- | --- |
| `XAI_API_KEY` | Server only | xAI key used by `/api/chat`. Injected in preview and on publish. Do not prefix it with `VITE_` and do not commit it. |

The model is `grok-4.5` via the OpenAI-compatible endpoint `https://api.x.ai/v1`.

## Run locally

```bash
npm install
XAI_API_KEY=your_key npm run dev
```

The dev server listens on port `8080`.

## Deploy

The production build is `npm run build`. On Vercel, set `XAI_API_KEY` in the project environment (server, not public). Publishing from the Grok app builder injects the same variable, so you do not paste a key into the UI.

## Project map

- `src/routes/index.tsx` — chat screen
- `src/routes/api/chat.ts` — streaming endpoint
- `src/lib/chat/stream.server.ts` — Grok call (Vercel AI SDK)
- `src/lib/chat/store.ts` — persisted conversations
- `src/components/chat/` — sidebar, thread, composer
