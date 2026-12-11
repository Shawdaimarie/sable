import { Download, Menu } from "lucide-react";
import { useEffect, useState } from "react";
import { Composer } from "@/components/chat/composer";
import { SettingsDialog } from "@/components/chat/settings-dialog";
import { Sidebar } from "@/components/chat/sidebar";
import { Thread } from "@/components/chat/thread";
import { Button } from "@/components/ui/button";
import { conversationToMarkdown, downloadMarkdown } from "@/lib/chat/export-markdown";
import { useChatStore } from "@/lib/chat/store";
import { useChatActions } from "@/lib/chat/use-chat";

export function ChatApp() {
  const [hydrated, setHydrated] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const conversations = useChatStore((state) => state.conversations);
  const activeId = useChatStore((state) => state.activeId);
  const conversation = conversations.find((item) => item.id === activeId) ?? null;
  const { send, regenerate, stop, streaming } = useChatActions();

  useEffect(() => {
    const mark = () => setHydrated(true);
    if (useChatStore.persist.hasHydrated()) mark();
    return useChatStore.persist.onFinishHydration(mark);
  }, []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape" && useChatStore.getState().streaming) stop();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [stop]);

  const messages = conversation?.messages ?? [];
  const title = messages.length > 0 ? (conversation?.title ?? "New chat") : "Sable";

  function exportChat() {
    if (!conversation || conversation.messages.length === 0) return;
    const slug = conversation.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 40);
    downloadMarkdown(`${slug || "chat"}.md`, conversationToMarkdown(conversation));
  }

  return (
    <div className="flex h-dvh bg-bg text-fg">
      <Sidebar className="hidden md:flex" onOpenSettings={() => setSettingsOpen(true)} />
      {navOpen ? (
        <div className="fixed inset-0 z-40 md:hidden">
          <button
            type="button"
            className="backdrop-in absolute inset-0 bg-black/45"
            aria-label="Close menu"
            onClick={() => setNavOpen(false)}
          />
          <div className="drawer-in absolute inset-y-0 left-0 flex">
            <Sidebar
              onOpenSettings={() => {
                setNavOpen(false);
                setSettingsOpen(true);
              }}
              onNavigate={() => setNavOpen(false)}
            />
          </div>
        </div>
      ) : null}
      <section className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center gap-2 px-3">
          <Button size="icon" className="md:hidden" aria-label="Open chats" onClick={() => setNavOpen(true)}>
            <Menu className="size-4" />
          </Button>
          <h2 className="min-w-0 flex-1 truncate text-sm font-medium">{title}</h2>
          <Button
            size="icon"
            aria-label="Export chat as markdown"
            disabled={!conversation || messages.length === 0}
            onClick={exportChat}
          >
            <Download className="size-4" />
          </Button>
        </header>
        <Thread
          messages={messages}
          streaming={streaming || !hydrated}
          onSuggest={(text) => {
            setDraft(text);
            const field = document.getElementById("composer");
            if (field instanceof HTMLTextAreaElement) field.focus();
          }}
          onRegenerate={() => void regenerate()}
        />
        <Composer
          draft={draft}
          onDraft={setDraft}
          streaming={streaming}
          disabled={!hydrated}
          onStop={stop}
          onSend={(text, attachment) => void send(text, attachment)}
        />
      </section>
      <SettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} />
    </div>
  );
}
