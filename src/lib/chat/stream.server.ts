import { streamText, type ModelMessage } from "ai";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { z } from "zod";
import { DEFAULT_SYSTEM_PROMPT } from "@/lib/chat/constants";

const MODEL = "grok-4.5";
const MAX_OUTPUT_TOKENS = 1400;

const imageSchema = z
  .string()
  .max(1_200_000)
  .refine(
    (value) =>
      value.startsWith("data:image/jpeg;base64,") ||
      value.startsWith("data:image/png;base64,") ||
      value.startsWith("data:image/webp;base64,"),
    "Unsupported image",
  );

const bodySchema = z.object({
  system: z.string().trim().max(4000).optional(),
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(12_000),
        image: imageSchema.optional(),
      }),
    )
    .min(1)
    .max(20),
});

export async function streamChat(request: Request): Promise<Response> {
  const apiKey = process.env.XAI_API_KEY;
  if (!apiKey) {
    return Response.json(
      { error: "AI is not available in this environment." },
      { status: 503 },
    );
  }

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return Response.json({ error: "That message could not be sent." }, { status: 400 });
  }

  let lastUser = -1;
  for (let index = parsed.data.messages.length - 1; index >= 0; index -= 1) {
    if (parsed.data.messages[index]?.role === "user") {
      lastUser = index;
      break;
    }
  }

  const messages: ModelMessage[] = [];
  parsed.data.messages.forEach((message, index) => {
    if (message.role === "assistant") {
      if (!message.content.trim()) return;
      messages.push({ role: "assistant", content: message.content });
      return;
    }
    const text = message.content.trim() || "What is in this image?";
    if (message.image && index === lastUser) {
      messages.push({
        role: "user",
        content: [
          { type: "text", text },
          { type: "image", image: message.image },
        ],
      });
      return;
    }
    messages.push({ role: "user", content: text });
  });

  if (!messages.length || messages[messages.length - 1]?.role !== "user") {
    return Response.json({ error: "Send a message to continue." }, { status: 400 });
  }

  const xai = createOpenAICompatible({
    name: "xai",
    baseURL: "https://api.x.ai/v1",
    apiKey,
  });

  const result = streamText({
    model: xai(MODEL),
    system: parsed.data.system?.trim() || DEFAULT_SYSTEM_PROMPT,
    messages,
    maxOutputTokens: MAX_OUTPUT_TOKENS,
    maxRetries: 1,
    timeout: { totalMs: 120_000 },
    abortSignal: request.signal,
    providerOptions: {
      openaiCompatible: { reasoningEffort: "low" },
    },
    onError: () => {
      /* surfaced through the text stream */
    },
  });

  return result.toTextStreamResponse({
    headers: {
      "Cache-Control": "no-cache, no-transform",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
