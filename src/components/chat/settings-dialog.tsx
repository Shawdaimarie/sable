import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { DEFAULT_SYSTEM_PROMPT } from "@/lib/chat/constants";
import { useChatStore } from "@/lib/chat/store";
import { Button } from "@/components/ui/button";

export function SettingsDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const systemPrompt = useChatStore((state) => state.systemPrompt);
  const setSystemPrompt = useChatStore((state) => state.setSystemPrompt);

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="backdrop-in fixed inset-0 z-50 bg-black/45" />
        <Dialog.Content className="dialog-panel panel-shadow fixed top-1/2 left-1/2 z-50 -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-line bg-elev p-4 focus:outline-none">
          <div className="flex items-start justify-between gap-3">
            <div>
              <Dialog.Title className="text-lg font-medium tracking-tight">Instructions</Dialog.Title>
              <Dialog.Description className="mt-1 text-sm text-muted">
                Sable follows this on every reply. It stays on this device.
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <Button size="icon" aria-label="Close instructions" className="shrink-0">
                <X className="size-4" />
              </Button>
            </Dialog.Close>
          </div>
          <textarea
            value={systemPrompt}
            onChange={(event) => setSystemPrompt(event.target.value.slice(0, 4000))}
            rows={8}
            className="mt-4 w-full resize-y rounded-md border border-line bg-bg px-3 py-3 text-sm leading-relaxed text-fg outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            aria-label="System prompt"
          />
          <div className="mt-3 flex items-center justify-between gap-3">
            <p className="text-xs text-faint">Replies stream from Grok.</p>
            <Button variant="outline" size="sm" onClick={() => setSystemPrompt(DEFAULT_SYSTEM_PROMPT)}>
              Reset
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
