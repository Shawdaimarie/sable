import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { DEFAULT_SYSTEM_PROMPT } from "@/lib/chat/constants";
import type { ChatMessage, Conversation } from "@/lib/chat/types";

const MAX_CONVERSATIONS = 40;
const MAX_MESSAGES = 80;

type ChatState = {
  conversations: Conversation[];
  activeId: string | null;
  systemPrompt: string;
  streaming: boolean;
  setStreaming: (value: boolean) => void;
  setSystemPrompt: (value: string) => void;
  newChat: () => void;
  select: (id: string) => void;
  remove: (id: string) => void;
  createConversation: (title: string) => string;
  appendMessage: (conversationId: string, message: ChatMessage) => void;
  patchMessage: (conversationId: string, messageId: string, patch: Partial<ChatMessage>) => void;
  dropLastAssistant: (conversationId: string) => void;
};

function trimConversations(list: Conversation[]) {
  return [...list]
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, MAX_CONVERSATIONS)
    .map((conversation) => ({
      ...conversation,
      messages: conversation.messages.slice(-MAX_MESSAGES),
    }));
}

const memory = new Map<string, string>();

const safeStorage = {
  getItem: (key: string) => {
    if (typeof window === "undefined") return memory.get(key) ?? null;
    return localStorage.getItem(key);
  },
  setItem: (key: string, value: string) => {
    if (typeof window === "undefined") {
      memory.set(key, value);
      return;
    }
    try {
      localStorage.setItem(key, value);
    } catch {
      try {
        const parsed = JSON.parse(value) as {
          state?: { conversations?: Conversation[] };
        };
        for (const conversation of parsed.state?.conversations ?? []) {
          for (const message of conversation.messages) {
            if (!message.attachments) continue;
            message.attachments = message.attachments.map((attachment) => ({
              id: attachment.id,
              name: attachment.name,
              omitted: true,
            }));
          }
        }
        localStorage.setItem(key, JSON.stringify(parsed));
      } catch {
        /* storage is full and the slim copy also failed */
      }
    }
  },
  removeItem: (key: string) => {
    if (typeof window === "undefined") {
      memory.delete(key);
      return;
    }
    localStorage.removeItem(key);
  },
};

export const useChatStore = create<ChatState>()(
  persist(
    (set) => ({
      conversations: [],
      activeId: null,
      systemPrompt: DEFAULT_SYSTEM_PROMPT,
      streaming: false,
      setStreaming: (streaming) => set({ streaming }),
      setSystemPrompt: (systemPrompt) => set({ systemPrompt }),
      newChat: () => set({ activeId: null }),
      select: (id) => set({ activeId: id }),
      remove: (id) =>
        set((state) => ({
          conversations: state.conversations.filter((conversation) => conversation.id !== id),
          activeId: state.activeId === id ? null : state.activeId,
        })),
      createConversation: (title) => {
        const id = crypto.randomUUID();
        const now = Date.now();
        const conversation: Conversation = {
          id,
          title: title.slice(0, 72) || "New chat",
          messages: [],
          createdAt: now,
          updatedAt: now,
        };
        set((state) => ({
          activeId: id,
          conversations: trimConversations([conversation, ...state.conversations]),
        }));
        return id;
      },
      appendMessage: (conversationId, message) =>
        set((state) => ({
          conversations: trimConversations(
            state.conversations.map((conversation) =>
              conversation.id === conversationId
                ? {
                    ...conversation,
                    updatedAt: Date.now(),
                    messages: [...conversation.messages, message].slice(-MAX_MESSAGES),
                  }
                : conversation,
            ),
          ),
        })),
      patchMessage: (conversationId, messageId, patch) =>
        set((state) => ({
          conversations: state.conversations.map((conversation) =>
            conversation.id === conversationId
              ? {
                  ...conversation,
                  updatedAt: Date.now(),
                  messages: conversation.messages.map((message) =>
                    message.id === messageId ? { ...message, ...patch } : message,
                  ),
                }
              : conversation,
          ),
        })),
      dropLastAssistant: (conversationId) =>
        set((state) => ({
          conversations: state.conversations.map((conversation) => {
            if (conversation.id !== conversationId) return conversation;
            const messages = [...conversation.messages];
            const last = messages[messages.length - 1];
            if (last?.role === "assistant") messages.pop();
            return { ...conversation, messages, updatedAt: Date.now() };
          }),
        })),
    }),
    {
      name: "sable-chat",
      storage: createJSONStorage(() => safeStorage),
      partialize: (state) => ({
        conversations: state.conversations,
        activeId: state.activeId,
        systemPrompt: state.systemPrompt,
      }),
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        state.streaming = false;
        state.conversations = state.conversations.map((conversation) => ({
          ...conversation,
          messages: conversation.messages.map((message) =>
            message.status === "streaming"
              ? message.content
                ? { ...message, status: "done" }
                : { ...message, status: "error", error: "Interrupted" }
              : message,
          ),
        }));
      },
    },
  ),
);

export function activeConversation(state: ChatState) {
  return state.conversations.find((conversation) => conversation.id === state.activeId) ?? null;
}
