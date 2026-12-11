import { ImagePlus, Mic, Send, Square, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { MAX_INPUT } from "@/lib/chat/constants";
import type { Attachment } from "@/lib/chat/types";

type SpeechRec = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechEvent) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

type SpeechEvent = {
  resultIndex: number;
  results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }>;
};

type SpeechCtor = new () => SpeechRec;

function speechCtor(): SpeechCtor | null {
  if (typeof window === "undefined") return null;
  const host = window as Window & {
    SpeechRecognition?: SpeechCtor;
    webkitSpeechRecognition?: SpeechCtor;
  };
  return host.SpeechRecognition ?? host.webkitSpeechRecognition ?? null;
}

async function compressImage(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const max = 1024;
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not read that image.");
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  return canvas.toDataURL("image/jpeg", 0.72);
}

export function Composer({
  streaming,
  disabled,
  onSend,
  onStop,
  draft,
  onDraft,
}: {
  streaming: boolean;
  disabled: boolean;
  onSend: (text: string, attachment?: Attachment) => void;
  onStop: () => void;
  draft: string;
  onDraft: (value: string) => void;
}) {
  const [attachment, setAttachment] = useState<Attachment | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [canSpeak, setCanSpeak] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const speechRef = useRef<SpeechRec | null>(null);
  const baseRef = useRef("");

  useEffect(() => {
    setCanSpeak(speechCtor() !== null);
    return () => speechRef.current?.stop();
  }, []);

  async function onFile(file: File | undefined) {
    setNotice(null);
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setNotice("Choose a JPEG, PNG, or WebP image.");
      return;
    }
    if (file.size > 8_000_000) {
      setNotice("That image is too large.");
      return;
    }
    try {
      const dataUrl = await compressImage(file);
      if (dataUrl.length > 1_100_000) {
        setNotice("That image is still too large after compressing.");
        return;
      }
      setAttachment({ id: crypto.randomUUID(), name: file.name, dataUrl });
    } catch {
      setNotice("Could not read that image.");
    }
  }

  function toggleSpeech() {
    const Ctor = speechCtor();
    if (!Ctor) return;
    if (listening) {
      speechRef.current?.stop();
      setListening(false);
      return;
    }
    const rec = new Ctor();
    rec.lang = "en-US";
    rec.continuous = true;
    rec.interimResults = true;
    baseRef.current = draft.trim();
    rec.onresult = (event) => {
      let finalText = "";
      let interim = "";
      for (let index = 0; index < event.results.length; index += 1) {
        const piece = event.results[index];
        if (!piece) continue;
        if (piece.isFinal) finalText += piece[0].transcript;
        else interim += piece[0].transcript;
      }
      const spoken = `${finalText} ${interim}`.replace(/\s+/g, " ").trim();
      const next = [baseRef.current, spoken].filter(Boolean).join(" ");
      onDraft(next.slice(0, MAX_INPUT));
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    speechRef.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch {
      setListening(false);
      setNotice("Microphone is unavailable.");
    }
  }

  function submit(event?: FormEvent) {
    event?.preventDefault();
    if (streaming || disabled) return;
    const text = draft.trim();
    if (!text && !attachment?.dataUrl) return;
    onSend(text, attachment ?? undefined);
    onDraft("");
    setAttachment(null);
    setNotice(null);
    speechRef.current?.stop();
    setListening(false);
  }

  return (
    <form onSubmit={submit} className="safe-bottom mx-auto w-full max-w-3xl px-4 pt-2">
      <div className="rounded-xl border border-line bg-elev p-3">
        {attachment ? (
          <div className="mb-3 flex items-center gap-3">
            {attachment.dataUrl ? (
              <img src={attachment.dataUrl} alt="" className="size-14 rounded-md object-cover" />
            ) : null}
            <span className="min-w-0 flex-1 truncate text-sm text-muted">{attachment.name}</span>
            <Button size="icon" aria-label="Remove image" onClick={() => setAttachment(null)}>
              <X className="size-4" />
            </Button>
          </div>
        ) : null}
        <label className="sr-only" htmlFor="composer">
          Message
        </label>
        <textarea
          id="composer"
          value={draft}
          rows={1}
          disabled={disabled}
          placeholder="Message Sable"
          onChange={(event) => onDraft(event.target.value.slice(0, MAX_INPUT))}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              submit();
            }
          }}
          className="max-h-40 min-h-11 w-full resize-none bg-transparent text-base leading-relaxed text-fg outline-none placeholder:text-faint"
        />
        <div className="mt-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="sr-only"
              onChange={(event) => {
                void onFile(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
            <Button
              size="icon"
              aria-label="Attach image"
              disabled={disabled || streaming}
              onClick={() => fileRef.current?.click()}
            >
              <ImagePlus className="size-4" />
            </Button>
            {canSpeak ? (
              <Button
                size="icon"
                aria-label={listening ? "Stop voice input" : "Start voice input"}
                aria-pressed={listening}
                disabled={disabled || streaming}
                onClick={toggleSpeech}
              >
                <Mic className={listening ? "size-4 text-danger" : "size-4"} />
              </Button>
            ) : null}
          </div>
          <div className="flex items-center gap-2">
            {draft.length > 6000 ? (
              <span className="text-xs text-faint tabular-nums">
                {draft.length}/{MAX_INPUT}
              </span>
            ) : null}
            {streaming ? (
              <Button variant="primary" size="icon" aria-label="Stop reply" onClick={onStop}>
                <Square className="size-3.5 fill-current" />
              </Button>
            ) : (
              <Button
                variant="primary"
                size="icon"
                type="submit"
                aria-label="Send message"
                disabled={disabled || (!draft.trim() && !attachment?.dataUrl)}
              >
                <Send className="size-4" />
              </Button>
            )}
          </div>
        </div>
      </div>
      {notice ? <p className="mt-2 text-sm text-danger">{notice}</p> : null}
      <p className="sr-only">Enter sends. Shift+Enter adds a new line.</p>
    </form>
  );
}
