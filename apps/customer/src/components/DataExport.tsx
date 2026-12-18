import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@stechad/ui/button";
import { notify } from "@stechad/ui/sonner";
import api from "@stechad/platform-client/apiService";
import { getErrorMessage } from "@stechad/platform-client/errors";

export type DataExportRow = {
  export_id: string;
  status: "pending" | "running" | "ready" | "failed" | "expired";
  size_bytes: number | null;
  created_at: string;
  expires_at: string | null;
  requested_by?: { email: string; first_name?: string; last_name?: string };
};

const DAY = 24 * 60 * 60 * 1000;
const POLL_MS = 10000;
const dateTime = (value: string) => new Date(value).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
const date = (value: string) => new Date(value).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });
function size(bytes: number | null) {
  if (!bytes) return "";
  const units = ["bytes", "KB", "MB", "GB"];
  let value = bytes, unit = 0;
  while (value >= 1024 && unit < units.length - 1) { value /= 1024; unit += 1; }
  return `${unit ? value.toFixed(1) : value} ${units[unit]}`;
}
const personName = (person: DataExportRow["requested_by"]) => person ? [person.first_name, person.last_name].filter(Boolean).join(" ") || person.email : "";

// Request, follow and download a data export. `path` is the export collection:
// `organizations/<id>/exports` for owners, or `account/exports` for the signed-in person.
export default function DataExport({ path, scope }: { path: string; scope: "organization" | "personal" }) {
  const [rows, setRows] = useState<DataExportRow[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const sequence = useRef(0);
  const load = useCallback(async () => {
    const request = ++sequence.current;
    try {
      const response = await api.get(path);
      if (request === sequence.current) { setRows(response.data.exports); setError(""); }
    } catch (cause) { if (request === sequence.current) setError(getErrorMessage(cause, "Could not load your exports. Try again.")); }
  }, [path]);
  useEffect(() => { setRows(null); void load(); return () => { sequence.current += 1; }; }, [load]);

  const latest = rows?.[0];
  const working = latest?.status === "pending" || latest?.status === "running";
  // While an export is being prepared, check on it every few seconds.
  useEffect(() => {
    if (!working) return;
    const timer = window.setInterval(() => void load(), POLL_MS);
    return () => window.clearInterval(timer);
  }, [working, load]);

  // One export a day; a failed one doesn't count.
  const counted = rows?.find((row) => row.status !== "failed" && Date.now() - +new Date(row.created_at) < DAY);
  const nextAllowed = counted ? new Date(+new Date(counted.created_at) + DAY).toISOString() : null;

  const requestExport = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await api.post(path, {});
      notify.success("Export requested. We'll email you when it's ready.");
      await load();
    } catch (cause) { notify.error(getErrorMessage(cause, "Could not request the export. Try again.")); }
    finally { setBusy(false); }
  };
  const download = async (row: DataExportRow) => {
    if (busy) return;
    setBusy(true);
    try {
      const response = await api.get(`${path}/${row.export_id}/download`);
      window.location.assign(response.data.url);
    } catch (cause) { notify.error(getErrorMessage(cause, "Could not start the download. Try again.")); await load(); }
    finally { setBusy(false); }
  };

  const ready = latest?.status === "ready" && latest.expires_at && +new Date(latest.expires_at) > Date.now() ? latest : null;
  return <div className="space-y-4">
    <p className="max-w-prose text-sm text-text-muted">
      {scope === "organization"
        ? "Download everything this organization holds: people, attendance, leave, expenses, performance, recruitment, projects and billing, as spreadsheets (.xlsx) and JSON, with receipts, CVs and talent page images. Chats aren't included. Only owners can export."
        : "Download a copy of your data: your profile, organizations, HR records, applications, talent pools and notifications, as spreadsheets (.xlsx) and JSON, with your photo and CVs."}
      {" "}We prepare the file in the background and email you when it's ready. The download is available for 7 days.
    </p>
    {error && <div role="alert" className="text-sm text-destructive"><p>{error}</p><Button type="button" variant="outline" size="sm" className="mt-2" onClick={() => void load()}>Retry</Button></div>}
    {rows === null && !error && <p role="status" className="text-sm">Loading exports…</p>}
    {rows && <div aria-live="polite" className="text-sm">
      {working && latest && <p role="status"><span className="font-medium">Preparing your export.</span> Requested {dateTime(latest.created_at)}. You can leave this page; we'll email you when it's ready.</p>}
      {ready && <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border p-3">
        <div><p className="font-medium">Export ready{ready.size_bytes ? ` · ${size(ready.size_bytes)}` : ""}</p><p className="text-xs text-text-muted">Requested {dateTime(ready.created_at)}{ready.requested_by ? ` by ${personName(ready.requested_by)}` : ""}. Available until {date(ready.expires_at!)}.</p></div>
        <Button type="button" disabled={busy} onClick={() => void download(ready)}>Download ZIP</Button>
      </div>}
      {latest?.status === "failed" && <p>The last export couldn't be prepared. Request it again; if it keeps failing, contact support.</p>}
      {latest && !working && !ready && latest.status !== "failed" && <p>Your last export, from {dateTime(latest.created_at)}, has expired.</p>}
    </div>}
    {rows && <div className="flex flex-wrap items-center gap-3">
      <Button type="button" variant="outline" disabled={busy || Boolean(nextAllowed)} onClick={() => void requestExport()}>{busy ? "Working…" : scope === "organization" ? "Export organization data" : "Download my data"}</Button>
      {nextAllowed && !working && <p className="text-xs text-text-muted">You can request one export a day. Next available {dateTime(nextAllowed)}.</p>}
    </div>}
  </div>;
}
