import type { Conversation } from "@/lib/chat/types";

export function conversationToMarkdown(conversation: Conversation) {
  const lines = [`# ${conversation.title}`, ""];
  for (const message of conversation.messages) {
    if (message.status === "streaming" && !message.content) continue;
    const who = message.role === "user" ? "You" : "Sable";
    lines.push(`## ${who}`, "");
    if (message.attachments?.length) {
      for (const attachment of message.attachments) {
        lines.push(`*(Image: ${attachment.name})*`, "");
      }
    }
    if (message.content) lines.push(message.content, "");
    if (message.error) lines.push(`> ${message.error}`, "");
  }
  return lines.join("\n").trim() + "\n";
}

export function downloadMarkdown(filename: string, markdown: string) {
  const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
