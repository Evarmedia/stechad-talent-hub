import { useEffect, useRef, useState } from "react";
import { Trash2, Upload } from "lucide-react";
import { Button } from "@stechad/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@stechad/ui/dialog";
import { getErrorMessage } from "@stechad/platform-client/errors";
import { pageApi, type MediaFile } from "./model";

const TYPES = ["image/png", "image/jpeg", "image/webp"];
// The organization's talent page images: pick one, upload PNG, JPG or WebP up to 5 MB, or delete one not on the page.
export default function MediaLibrary({ organizationId, files, onFiles, open, onClose, onPick, whereUsed }: {
  organizationId: string; files: MediaFile[]; onFiles: (files: MediaFile[]) => void; open: boolean; onClose: () => void; onPick: (file: MediaFile) => void;
  // Where the draft shows an image. The server knows only what was saved, and keeps those too.
  whereUsed: (fileId: string) => string | undefined;
}) {
  const input = useRef<HTMLInputElement>(null);
  const from = useRef<HTMLElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { if (!open) setError(""); }, [open]);
  const upload = async (file?: File) => {
    if (!file) return;
    setError("");
    if (!TYPES.includes(file.type)) { setError("Upload a PNG, JPG or WebP image"); return; }
    if (file.size > 5 * 1024 * 1024) { setError("Images can be up to 5 MB"); return; }
    setBusy(true);
    try { const added = await pageApi.upload(organizationId, file); onFiles([added, ...files]); onPick(added); }
    catch (cause) { setError(getErrorMessage(cause, "Could not upload the image. Try again.")); }
    finally { setBusy(false); if (input.current) input.current.value = ""; }
  };
  const remove = async (file: MediaFile) => {
    const place = whereUsed(file.file_id);
    setError(place ? `This image is used in ${place}. Remove it there first.` : "");
    if (place) return;
    try { await pageApi.removeMedia(organizationId, file.file_id); onFiles(files.filter((row) => row.file_id !== file.file_id)); }
    catch (cause) { setError(getErrorMessage(cause, "Could not delete the image.")); }
  };
  return <Dialog open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
    {/* The dialog has no trigger of its own, so it would leave the focus nowhere. */}
    <DialogContent className="max-w-3xl" onOpenAutoFocus={() => { from.current = document.activeElement as HTMLElement; }} onCloseAutoFocus={(event) => { event.preventDefault(); from.current?.focus(); }}>
      <DialogHeader><DialogTitle>Images</DialogTitle><DialogDescription>Choose an image, or upload a PNG, JPG or WebP up to 5 MB.</DialogDescription></DialogHeader>
      <div className="flex items-center gap-3">
        <input ref={input} type="file" accept={TYPES.join(",")} className="sr-only" id="talent-media-upload" onChange={(event) => void upload(event.target.files?.[0])} />
        <Button type="button" variant="outline" disabled={busy} onClick={() => input.current?.click()}><Upload className="mr-2 h-4 w-4" aria-hidden />{busy ? "Uploading…" : "Upload image"}</Button>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </div>
      {files.length ? <ul className="grid max-h-[55vh] auto-rows-max grid-cols-2 gap-3 overflow-y-auto sm:grid-cols-3">
        {files.map((file) => <li key={file.file_id} className="group relative overflow-hidden rounded-md border border-border">
          <button type="button" className="block w-full border-0 bg-transparent p-0" onClick={() => onPick(file)} aria-label="Use this image"><img src={file.url} alt="" className="aspect-[4/3] w-full bg-muted object-contain transition-transform group-hover:scale-[1.02]" /></button>
          <button type="button" className="absolute right-2 top-2 rounded-md border-0 bg-white/90 p-1.5 text-text-main shadow hover:bg-white" aria-label="Delete this image" onClick={() => void remove(file)}><Trash2 className="h-4 w-4" aria-hidden /></button>
        </li>)}
      </ul> : <p className="rounded-md border border-dashed border-border p-8 text-center text-sm text-text-muted">No images yet. Upload your logo or a photo of your team.</p>}
    </DialogContent>
  </Dialog>;
}
