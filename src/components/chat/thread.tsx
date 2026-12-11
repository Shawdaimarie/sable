import { Check, Copy, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Markdown } from "@/components/chat/markdown";
import { SUGGESTIONS } from "@/lib/chat/constants";
import type { ChatMessage } from "@/lib/chat/types";

export function Thread({
  messages,
  onSuggest,
  onRegenerate,
  streaming,
}: {
  messages: ChatMessage[];
  onSuggest: (text: string) => void;
  onRegenerate: () => void;
  streaming: boolean;
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const stickRef = useRef(true);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el || !stickRef.current) return;
    el.scrollTop = el.scrollHeight;
  }, [messages]);

  if (messages.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-4">
        <div className="w-full max-w-xl">
          <h1 className="text-center text-3xl font-medium tracking-tight text-balance">
            What should we work on?
          </h1>
          <p className="mx-auto mt-3 max-w-md text-center text-sm text-pretty text-muted">
            A quiet chat with Grok. Draft, reason, or think something through.
          </p>
          <div className="mt-8 grid gap-2 sm:grid-cols-2">
            {SUGGESTIONS.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => onSuggest(suggestion)}
                disabled={streaming}
                className="rounded-xl border border-line bg-elev px-4 py-3 text-left text-sm text-fg transition-colors duration-150 hover:bg-subtle disabled:opacity-40"
              >
                {suggestion}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={scrollerRef}
      className="scroll-thin flex-1 overflow-y-auto"
      onScroll={(event) => {
        const el = event.currentTarget;
        stickRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
      }}
    >
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6">
        {messages.map((message, index) => (
          <Message
            key={message.id}
            message={message}
            canRegenerate={!streaming && index === messages.length - 1 && message.role === "assistant"}
            onRegenerate={onRegenerate}
          />
        ))}
      </div>
    </div>
  );
}

function Message({
  message,
  canRegenerate,
  onRegenerate,
}: {
  message: ChatMessage;
  canRegenerate: boolean;
  onRegenerate: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === "user";
  const live = message.status === "streaming";

  async function copy() {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      setCopied(false);
    }
  }

  if (isUser) {
    return (
      <article className="msg-in ml-auto flex w-fit max-w-full flex-col items-end">
        {message.attachments?.map((attachment) =>
          attachment.dataUrl ? (
            <img
              key={attachment.id}
              src={attachment.dataUrl}
              alt={attachment.name}
              className="mb-2 max-h-56 rounded-md object-cover"
            />
          ) : (
            <p key={attachment.id} className="mb-2 text-xs text-faint">
              {attachment.omitted ? "Image was not kept on this device." : attachment.name}
            </p>
          ),
        )}
        {message.content ? (
          <div className="max-w-xl rounded-xl bg-user px-4 py-3 text-sm leading-relaxed text-pretty whitespace-pre-wrap">
            {message.content}
          </div>
        ) : null}
      </article>
    );
  }

  return (
    <article className="msg-in" aria-live={live ? "polite" : undefined}>
      {live && !message.content ? (
        <div className="flex items-center gap-3">
          <span className="thinking text-sm">Thinking</span>
          <span className="flex gap-1" aria-hidden="true">
            <i className="dot size-1.5 rounded-full bg-faint" />
            <i className="dot size-1.5 rounded-full bg-faint" />
            <i className="dot size-1.5 rounded-full bg-faint" />
          </span>
        </div>
      ) : (
        <Markdown content={message.content} live={live} />
      )}
      {message.error ? <p className="mt-2 text-sm text-danger">{message.error}</p> : null}
      {!live && (message.content || message.error) ? (
        <div className="mt-2 flex gap-1">
          {message.content ? (
            <button
              type="button"
              onClick={copy}
              className="inline-flex h-8 items-center gap-1 rounded-sm px-2 text-xs text-faint hover:bg-subtle hover:text-fg"
            >
              {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
              {copied ? "Copied" : "Copy"}
            </button>
          ) : null}
          {canRegenerate ? (
            <button
              type="button"
              onClick={onRegenerate}
              className="inline-flex h-8 items-center gap-1 rounded-sm px-2 text-xs text-faint hover:bg-subtle hover:text-fg"
            >
              <RotateCcw className="size-3.5" />
              Retry
            </button>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}
