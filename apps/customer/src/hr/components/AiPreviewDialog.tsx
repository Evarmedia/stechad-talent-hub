import type { ReactNode } from "react";
import { Button } from "@stechad/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@stechad/ui/dialog";

// The preview every "Fill from …" action opens: nothing changes in the form until "Use these".
export default function AiPreviewDialog({ open, title, busy, busyLabel, error, canUse, onClose, onRetry, onUse, children }: {
  open: boolean; title: string; busy: boolean; busyLabel: string; error: string; canUse: boolean;
  onClose: () => void; onRetry: () => void; onUse: () => void; children?: ReactNode;
}) {
  return <Dialog open={open} onOpenChange={next => { if (!next) onClose(); }}>
    <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-lg">
      <DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>AI can get things wrong or miss details. Check what it found before you use it.</DialogDescription></DialogHeader>
      {busy && <p role="status">{busyLabel}</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {!busy && !error && children}
      <DialogFooter className="gap-2">
        <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
        <Button type="button" variant="outline" disabled={busy} onClick={onRetry}>Try again</Button>
        <Button type="button" disabled={busy || !canUse} onClick={onUse}>Use these</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}
