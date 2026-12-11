import { useRef } from "react";
import { apiPath } from "@/lib/api-path";
import { activeConversation, useChatStore } from "@/lib/chat/store";
import type { Attachment, ChatMessage } from "@/lib/chat/types";

type PayloadMessage = {
  role: "user" | "assistant";
  content: string;
  image?: string;
};

function titleFrom(text: string) {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return "Image";
  return clean.length > 48 ? `${clean.slice(0, 48).trimEnd()}…` : clean;
}

function toPayload(messages: ChatMessage[]): PayloadMessage[] {
  const usable = messages.filter(
    (message) =>
      message.status !== "streaming" &&
      message.status !== "error" &&
      (message.content.trim() || message.attachments?.some((item) => item.dataUrl)),
  );
  const slice = usable.slice(-20);
  let lastUser = -1;
  for (let index = slice.length - 1; index >= 0; index -= 1) {
    if (slice[index]?.role === "user") {
      lastUser = index;
      break;
    }
  }
  return slice.map((message, index) => {
    const image =
      message.role === "user" && index === lastUser
        ? message.attachments?.find((item) => item.dataUrl)?.dataUrl
        : undefined;
    return {
      role: message.role,
      content: message.content,
      ...(image ? { image } : {}),
    };
  });
}

export function useChatActions() {
  const abortRef = useRef<AbortController | null>(null);
  const streaming = useChatStore((state) => state.streaming);

  async function streamInto(conversationId: string, assistantId: string) {
    const snapshot = useChatStore.getState();
    const conversation = snapshot.conversations.find((item) => item.id === conversationId);
    if (!conversation) return;

    const payload = toPayload(conversation.messages.filter((message) => message.id !== assistantId));
    const controller = new AbortController();
    abortRef.current = controller;
    snapshot.setStreaming(true);

    try {
      const response = await fetch(apiPath("/api/chat"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          system: snapshot.systemPrompt,
          messages: payload,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        let message = `Request failed (${response.status})`;
        try {
          const data = (await response.json()) as { error?: string };
          if (data.error) message = data.error;
        } catch {
          /* keep status message */
        }
        throw new Error(message);
      }

      if (!response.body) throw new Error("No response stream.");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let text = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        text += decoder.decode(value, { stream: true });
        useChatStore.getState().patchMessage(conversationId, assistantId, {
          content: text,
          status: "streaming",
        });
      }
      text += decoder.decode();
      if (!text.trim()) throw new Error("No reply came back. Try again.");
      useChatStore.getState().patchMessage(conversationId, assistantId, {
        content: text,
        status: "done",
        error: undefined,
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        const current = useChatStore
          .getState()
          .conversations.find((item) => item.id === conversationId)
          ?.messages.find((message) => message.id === assistantId);
        useChatStore.getState().patchMessage(conversationId, assistantId, {
          status: current?.content ? "done" : "error",
          error: current?.content ? undefined : "Stopped",
        });
        return;
      }
      const message = error instanceof Error ? error.message : "Something went wrong.";
      const current = useChatStore
        .getState()
        .conversations.find((item) => item.id === conversationId)
        ?.messages.find((item) => item.id === assistantId);
      useChatStore.getState().patchMessage(conversationId, assistantId, {
        status: "error",
        error: message,
        content: current?.content ?? "",
      });
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      useChatStore.getState().setStreaming(false);
    }
  }

  async function send(text: string, attachment?: Attachment) {
    const trimmed = text.trim();
    if (useChatStore.getState().streaming) return;
    if (!trimmed && !attachment?.dataUrl) return;

    const state = useChatStore.getState();
    let conversationId = state.activeId;
    const existing = state.conversations.find((item) => item.id === conversationId);
    if (!conversationId || !existing) {
      conversationId = state.createConversation(titleFrom(trimmed));
    } else if (existing.messages.length === 0) {
      useChatStore.setState({
        conversations: state.conversations.map((item) =>
          item.id === conversationId ? { ...item, title: titleFrom(trimmed) } : item,
        ),
      });
    }

    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: trimmed,
      attachments: attachment ? [attachment] : undefined,
      status: "done",
    };
    const assistantId = crypto.randomUUID();
    const assistant: ChatMessage = {
      id: assistantId,
      role: "assistant",
      content: "",
      status: "streaming",
    };
    const store = useChatStore.getState();
    store.appendMessage(conversationId, userMessage);
    store.appendMessage(conversationId, assistant);
    await streamInto(conversationId, assistantId);
  }

  async function regenerate() {
    if (useChatStore.getState().streaming) return;
    const state = useChatStore.getState();
    const conversation = activeConversation(state);
    if (!conversation) return;
    const last = conversation.messages[conversation.messages.length - 1];
    if (last?.role !== "assistant") return;
    state.dropLastAssistant(conversation.id);
    const assistantId = crypto.randomUUID();
    useChatStore.getState().appendMessage(conversation.id, {
      id: assistantId,
      role: "assistant",
      content: "",
      status: "streaming",
    });
    await streamInto(conversation.id, assistantId);
  }

  function stop() {
    abortRef.current?.abort();
  }

  return { send, regenerate, stop, streaming };
}
