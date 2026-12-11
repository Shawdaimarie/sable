import { formatDistanceToNow } from "date-fns";
import { Moon, Plus, Settings, Sun, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useChatStore } from "@/lib/chat/store";
import { cn } from "@/lib/utils";

export function Sidebar({
  onNavigate,
  className,
  onOpenSettings,
}: {
  onNavigate?: () => void;
  className?: string;
  onOpenSettings: () => void;
}) {
  const conversations = useChatStore((state) => state.conversations);
  const activeId = useChatStore((state) => state.activeId);
  const streaming = useChatStore((state) => state.streaming);
  const newChat = useChatStore((state) => state.newChat);
  const select = useChatStore((state) => state.select);
  const remove = useChatStore((state) => state.remove);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);

  const ordered = [...conversations].sort((a, b) => b.updatedAt - a.updatedAt);

  return (
    <aside className={cn("flex h-full w-72 shrink-0 flex-col border-r border-line bg-elev", className)}>
      <div className="flex items-center gap-3 px-4 pt-4 pb-3">
        <span className="grid size-9 place-items-center rounded-md bg-accent text-sm font-medium text-accent-fg">
          S
        </span>
        <div>
          <p className="text-base font-medium tracking-tight">Sable</p>
          <p className="text-xs text-faint">Chat with Grok</p>
        </div>
      </div>
      <div className="px-3 pb-3">
        <Button
          variant="outline"
          className="w-full justify-start"
          onClick={() => {
            if (!streaming) newChat();
            onNavigate?.();
          }}
        >
          <Plus className="size-4" />
          New chat
        </Button>
      </div>
      <nav className="scroll-thin flex-1 overflow-y-auto px-2" aria-label="Conversations">
        {ordered.length === 0 ? (
          <p className="px-2 py-3 text-sm text-faint">No chats yet</p>
        ) : (
          <ul className="flex flex-col gap-1 pb-3">
            {ordered.map((conversation) => {
              const active = conversation.id === activeId;
              const confirming = pendingDelete === conversation.id;
              return (
                <li key={conversation.id}>
                  <div
                    className={cn(
                      "group flex items-center gap-1 rounded-md pr-1",
                      active ? "bg-subtle" : "hover:bg-subtle",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        select(conversation.id);
                        onNavigate?.();
                      }}
                      className="min-w-0 flex-1 px-3 py-2 text-left"
                    >
                      <span className="block truncate text-sm">{conversation.title}</span>
                      <span className="mt-0.5 block text-xs text-faint tabular-nums">
                        {formatDistanceToNow(conversation.updatedAt, { addSuffix: true })}
                      </span>
                    </button>
                    {confirming ? (
                      <button
                        type="button"
                        className="h-8 shrink-0 rounded-sm px-2 text-xs text-danger"
                        onClick={() => {
                          remove(conversation.id);
                          setPendingDelete(null);
                        }}
                      >
                        Delete
                      </button>
                    ) : (
                      <button
                        type="button"
                        aria-label={`Delete ${conversation.title}`}
                        className="grid size-8 shrink-0 place-items-center rounded-sm text-faint opacity-100 hover:text-fg md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
                        onClick={() => setPendingDelete(conversation.id)}
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </nav>
      <div className="safe-bottom flex items-center gap-1 border-t border-line px-2 pt-2">
        <Button className="flex-1 justify-start" onClick={onOpenSettings}>
          <Settings className="size-4" />
          Instructions
        </Button>
        <ThemeToggle />
      </div>
    </aside>
  );
}

function ThemeToggle() {
  function toggle() {
    const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
    document.documentElement.dataset.theme = next;
    document.documentElement.style.colorScheme = next;
    localStorage.setItem("sable-theme", next);
  }

  return (
    <Button size="icon" aria-label="Toggle color theme" onClick={toggle}>
      <Sun className="icon-sun size-4" />
      <Moon className="icon-moon size-4" />
    </Button>
  );
}
