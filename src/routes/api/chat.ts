import { createFileRoute } from "@tanstack/react-router";
import { streamChat } from "@/lib/chat/stream.server";

export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => streamChat(request),
    },
  },
});
