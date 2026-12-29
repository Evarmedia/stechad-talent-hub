// Import people (13d, #36): Upload → Match columns → Review and send → results. The file is read in the browser and
// never uploaded; the server matches columns (AI, or header names), checks rows, and sends invitations 25 at a time.
import { Badge } from "@stechad/ui/badge";
import { Button } from "@stechad/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@stechad/ui/card";
import { Input } from "@stechad/ui/input";
import { Label } from "@stechad/ui/label";
import { Progress } from "@stechad/ui/progress";
import { Switch } from "@stechad/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@stechad/ui/table";
import apiService from "@stechad/platform-client/apiService";
import { getErrorMessage } from "@stechad/platform-client/errors";
import { ArrowLeft, Check, CheckCircle2, Download, FileSpreadsheet, Loader2, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAuthContext } from "../../../../hooks/useAuthContext";
import { announceWorkforceChange } from "../../../lib/workforceChanged";
import { can } from "../../../lib/permissions";
import { useRoleTitle } from "../../../hooks/useRoleTitle";
import { readFile, TEMPLATE_HEADERS, toCsv, type Sheet } from "./workforceImport/readFile";

const FIELDS = [
  ["email", "Email address"], ["first_name", "First name"], ["last_name", "Last name"], ["full_name", "Full name"],
  ["role", "HR role"], ["department", "Department"], ["job_title", "Job title"],
] as const;
type Field = typeof FIELDS[number][0];
type Values = Record<Exclude<Field, "full_name">, string>;
type Checked = { status: "ready" | "skip" | "fix"; reason: string; values: Values; new_department?: boolean };
type CheckResult = { rows: Checked[]; summary: { ready: number; skip: number; fix: number; new_departments: string[] } };
type Sent = { status: "sent" | "skipped" | "failed"; reason: string; email: string };
type Outcome = { sent: number; skipped: number; failed: { values: Values; reason: string }[]; departments: string[] };
const BATCH = 25;
const EDITABLE: [keyof Values, string][] = [["email", "Email"], ["first_name", "First name"], ["last_name", "Last name"], ["role", "HR role"], ["department", "Department"], ["job_title", "Job title"]];
const STATUS = { ready: ["Ready", "bg-emerald-50 text-emerald-700 border-emerald-200"], skip: ["Will skip", "bg-muted text-muted-foreground"], fix: ["Fix", "bg-red-50 text-red-700 border-red-200"] } as const;
const select = "h-10 w-full rounded-md border bg-background px-3 text-sm";

const post = async <T,>(step: string, body: unknown) => ((await apiService.post(`admin/workforce/import/${step}`, body)) as { data: T }).data;
const download = (name: string, rows: string[][]) => {
  const url = URL.createObjectURL(new Blob([toCsv(rows)], { type: "text/csv;charset=utf-8" }));
  const link = Object.assign(document.createElement("a"), { href: url, download: name });
  link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
};
const label = (field: Field | "") => FIELDS.find(([key]) => key === field)?.[1] ?? "Don't import";

const Steps = ({ step }: { step: number }) => (
  <ol className="flex flex-wrap gap-x-6 gap-y-2 text-sm" aria-label="Import steps">
    {["Upload", "Match columns", "Review and send"].map((name, index) => (
      <li key={name} aria-current={index === step ? "step" : undefined} className={`flex items-center gap-2 ${index === step ? "font-semibold text-foreground" : "text-muted-foreground"}`}>
        <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs tabular-nums ${index < step ? "bg-primary text-white" : index === step ? "border-2 border-primary text-primary" : "border"}`}>{index < step ? <Check className="h-3.5 w-3.5" aria-label="Done" /> : index + 1}</span>{name}
      </li>
    ))}
  </ol>
);

export default function WorkforceImport() {
  const { user } = useAuthContext();
  const title = useRoleTitle();
  const fileInput = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState(0);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [fileName, setFileName] = useState("");
  const [mapping, setMapping] = useState<(Field | "")[]>([]);
  const [note, setNote] = useState("");
  const [check, setCheck] = useState<CheckResult | null>(null);
  const [edits, setEdits] = useState<Record<number, Values>>({});
  const [createDepartments, setCreateDepartments] = useState(true);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const run = async (work: () => Promise<void>) => {
    setBusy(true); setError("");
    try { await work(); } catch (cause) { setError(getErrorMessage(cause, "Something went wrong. Try again.")); } finally { setBusy(false); }
  };

  const choose = (file?: File) => file && void run(async () => {
    const read = await readFile(file);
    const matched = await post<{ mapping: (Field | "")[]; source: string; note?: string }>("columns", { columns: read.headers.map((header, index) => ({ header, samples: read.rows.slice(0, 3).map(row => row[index]) })) });
    setSheet(read); setFileName(file.name); setMapping(matched.mapping); setNote(matched.source === "headers" ? matched.note || "Columns were matched by their names." : ""); setStep(1);
  });

  const records = (): Record<Field, string>[] => (sheet?.rows ?? []).map(row => Object.fromEntries(mapping.flatMap((field, index) => field ? [[field, row[index]]] : [])) as Record<Field, string>);
  const runCheck = (rows: Record<string, string>[]) => run(async () => { setCheck(await post<CheckResult>("check", { rows })); setEdits({}); setStep(2); });
  // Rows as they stand now: the server's cleaned values, with any inline fixes on top.
  const current = () => (check?.rows ?? []).map((row, index) => edits[index] ?? row.values);

  const pick = (column: number, field: Field | "") => setMapping(mapping.map((value, index) => index === column ? field : field && value === field ? "" : value));

  const send = () => run(async () => {
    if (!check) return;
    const ready = check.rows.filter(row => row.status === "ready").map(row => row.values);
    const result: Outcome = { sent: 0, skipped: check.summary.skip, failed: check.rows.filter(row => row.status === "fix").map(row => ({ values: row.values, reason: row.reason })), departments: [] };
    setProgress({ done: 0, total: ready.length });
    for (let start = 0; start < ready.length; start += BATCH) {
      const batch = ready.slice(start, start + BATCH);
      try {
        const answer = await post<{ rows: Sent[]; departments_created: string[] }>("send", { rows: batch, create_departments: createDepartments });
        answer.rows.forEach((row, index) => {
          if (row.status === "sent") result.sent += 1;
          else if (row.status === "skipped") result.skipped += 1;
          else result.failed.push({ values: batch[index], reason: row.reason });
        });
        result.departments.push(...answer.departments_created);
      } catch (cause) {
        // A whole batch refused (network, session): its rows go to the failed list so they can be sent again.
        const reason = getErrorMessage(cause);
        result.failed.push(...batch.map(values => ({ values, reason })));
      }
      setProgress({ done: Math.min(start + BATCH, ready.length), total: ready.length });
    }
    await post("finish", { totals: { rows: check.rows.length, sent: result.sent, skipped: result.skipped, failed: result.failed.length, departments_created: result.departments.length } }).catch(() => {});
    if (result.sent) announceWorkforceChange();
    setOutcome(result); setProgress(null);
  });

  const restart = () => { setStep(0); setSheet(null); setCheck(null); setOutcome(null); setEdits({}); setError(""); if (fileInput.current) fileInput.current.value = ""; };

  if (!can(user, "manage_staff")) return (
    <div className="space-y-6 p-4 md:p-8"><h1 className="text-2xl font-bold text-primary">Import people</h1><p className="text-sm text-muted-foreground">You need the Manage staff permission to import people. Ask an HR administrator.</p></div>
  );

  const counts = check?.summary;
  const fixRows = (check?.rows ?? []).map((row, index) => ({ row, index })).filter(({ row }) => row.status === "fix");

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 md:p-8">
      <div className="space-y-3">
        <Link to="/admin/workforce" className="inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" aria-hidden="true" />Workforce</Link>
        <h1 className="text-2xl font-bold tracking-tight text-primary">Import people</h1>
        <p className="max-w-2xl text-sm text-muted-foreground">Invite up to 100 people from a CSV or Excel file. Each person gets an invitation email that lasts 7 days. Your file stays on this device: only the rows you send are shared.</p>
        {!outcome && <Steps step={step} />}
      </div>

      {error && <p role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      {outcome ? (
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2 text-lg"><CheckCircle2 className="h-5 w-5 text-emerald-600" aria-hidden="true" />Import finished</CardTitle></CardHeader>
          <CardContent className="space-y-5">
            <dl className="grid grid-cols-3 gap-3">
              {([["Invitations sent", outcome.sent], ["Skipped", outcome.skipped], ["Not sent", outcome.failed.length]] as const).map(([name, value]) => (
                <div key={name} className="rounded-lg border p-3 sm:p-4"><dt className="text-xs text-muted-foreground sm:text-sm">{name}</dt><dd className="text-xl sm:text-2xl font-semibold tabular-nums">{value}</dd></div>
              ))}
            </dl>
            {outcome.departments.length > 0 && <p className="text-sm">New departments: {outcome.departments.join(", ")}.</p>}
            {outcome.failed.length > 0 && <p className="text-sm text-muted-foreground">Download the rows that weren't sent, fix them and import the file again. People already invited are skipped.</p>}
            <div className="flex flex-col gap-3 sm:flex-row">
              {outcome.failed.length > 0 && <Button variant="outline" className="min-h-11 gap-2" onClick={() => download("staff-not-sent.csv", [[...TEMPLATE_HEADERS, "Reason"], ...outcome.failed.map(({ values, reason }) => [...EDITABLE.map(([key]) => values[key] ?? ""), reason])])}><Download className="h-4 w-4" aria-hidden="true" />Download rows not sent</Button>}
              <Button variant="outline" className="min-h-11" onClick={restart}>Import another file</Button>
              <Button asChild className="min-h-11"><Link to="/admin/workforce">Back to Workforce</Link></Button>
            </div>
          </CardContent>
        </Card>
      ) : step === 0 ? (
        <Card>
          <CardContent className="space-y-5 pt-6">
            <label htmlFor="import-file" className={`flex cursor-pointer flex-col items-center gap-3 rounded-lg border-2 border-dashed p-10 text-center transition-colors hover:bg-muted/40 ${busy ? "pointer-events-none opacity-60" : ""}`}
              onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); choose(event.dataTransfer.files[0]); }}>
              {busy ? <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" aria-hidden="true" /> : <Upload className="h-8 w-8 text-muted-foreground" aria-hidden="true" />}
              <span className="font-medium">{busy ? "Reading the file…" : "Choose a file or drop it here"}</span>
              <span className="text-sm text-muted-foreground">CSV or Excel (.xlsx), up to 2 MB and 100 people. The first row must be the column names.</span>
            </label>
            <input ref={fileInput} id="import-file" type="file" accept=".csv,.xlsx" className="sr-only" disabled={busy} onChange={event => choose(event.target.files?.[0])} />
            <div className="flex flex-col gap-2 border-t pt-5 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-muted-foreground">Columns: email (required), first name, last name, HR role (default {title("staff")}), department and job title. Employee IDs are created for you.</p>
              <Button variant="outline" className="min-h-11 shrink-0 gap-2" onClick={() => download("staff-import-template.csv", [TEMPLATE_HEADERS, ["ada.obi@example.com", "Ada", "Obi", title("staff"), "Operations", "Field supervisor"]])}><FileSpreadsheet className="h-4 w-4" aria-hidden="true" />Download template</Button>
            </div>
          </CardContent>
        </Card>
      ) : step === 1 && sheet ? (
        <Card>
          <CardHeader className="space-y-1">
            <CardTitle className="text-lg">Match columns</CardTitle>
            <p className="text-sm text-muted-foreground">{fileName}: {sheet.rows.length} {sheet.rows.length === 1 ? "person" : "people"}. Check what each column holds. Columns set to "Don't import" are left out.</p>
            {note && <p className="text-sm text-amber-700">{note}</p>}
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="divide-y rounded-lg border">
              {sheet.headers.map((header, index) => (
                <div key={index} className="grid gap-2 p-4 sm:grid-cols-[1fr_16rem] sm:items-center">
                  <div className="min-w-0"><p className="font-medium">{header}</p><p className="truncate text-sm text-muted-foreground">{sheet.rows.slice(0, 3).map(row => row[index]).filter(Boolean).join(" · ") || "Empty"}</p></div>
                  <select aria-label={`${header} column`} className={select} value={mapping[index] ?? ""} onChange={event => pick(index, event.target.value as Field | "")}>
                    <option value="">{label("")}</option>
                    {FIELDS.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
                  </select>
                </div>
              ))}
            </div>
            {!mapping.includes("email") && <p className="text-sm text-red-700">Choose the column that holds email addresses.</p>}
            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
              <Button variant="outline" className="min-h-11" disabled={busy} onClick={restart}>Choose another file</Button>
              <Button className="min-h-11 gap-2" disabled={busy || !mapping.includes("email")} onClick={() => void runCheck(records())}>{busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}Check {sheet.rows.length} {sheet.rows.length === 1 ? "row" : "rows"}</Button>
            </div>
          </CardContent>
        </Card>
      ) : check && counts ? (
        <div className="space-y-6">
          <div className="grid grid-cols-3 gap-3">
            {([["ready", "Ready to invite", counts.ready], ["skip", "Will skip", counts.skip], ["fix", "Need fixing", counts.fix]] as const).map(([key, name, value]) => (
              <div key={key} className="rounded-lg border bg-card p-3 sm:p-4"><p className="text-xs text-muted-foreground sm:text-sm">{name}</p><p className="text-xl font-semibold tabular-nums sm:text-2xl">{value}</p></div>
            ))}
          </div>

          {fixRows.length > 0 && (
            <Card>
              <CardHeader className="space-y-1"><CardTitle className="text-lg">Fix {fixRows.length} {fixRows.length === 1 ? "row" : "rows"}</CardTitle><p className="text-sm text-muted-foreground">Correct them here and check again, or send the rest: rows that still need fixing aren't sent.</p></CardHeader>
              <CardContent className="space-y-4">
                {fixRows.slice(0, 50).map(({ row, index }) => {
                  const values = edits[index] ?? row.values;
                  return (
                    <fieldset key={index} className="space-y-3 rounded-lg border border-red-200 p-4">
                      <legend className="px-1 text-sm font-medium">Row {index + 2}: <span className="font-normal text-red-700">{row.reason}</span></legend>
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                        {EDITABLE.map(([key, name]) => (
                          <div key={key} className="space-y-1"><Label htmlFor={`fix-${index}-${key}`} className="text-xs">{name}</Label>
                            <Input id={`fix-${index}-${key}`} value={values[key]} disabled={busy} onChange={event => setEdits({ ...edits, [index]: { ...values, [key]: event.target.value } })} /></div>
                        ))}
                      </div>
                    </fieldset>
                  );
                })}
                {fixRows.length > 50 && <p className="text-sm text-muted-foreground">Showing the first 50. Fix the file and import it again for the rest.</p>}
                <Button variant="outline" className="min-h-11" disabled={busy || !Object.keys(edits).length} onClick={() => void runCheck(current())}>Check again</Button>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader className="space-y-1"><CardTitle className="text-lg">All rows</CardTitle><p className="text-sm text-muted-foreground">Rows marked Will skip are people already in the organization, already invited, or repeated in the file.</p></CardHeader>
            <CardContent className="overflow-x-auto">
              <Table className="min-w-[760px]">
                <TableHeader><TableRow><TableHead className="w-16">Row</TableHead><TableHead>Status</TableHead><TableHead>Email</TableHead><TableHead>Name</TableHead><TableHead>HR role</TableHead><TableHead>Department</TableHead><TableHead>Note</TableHead></TableRow></TableHeader>
                <TableBody>
                  {check.rows.map((row, index) => (
                    <TableRow key={index}>
                      <TableCell className="tabular-nums text-muted-foreground">{index + 2}</TableCell>
                      <TableCell><Badge variant="outline" className={`whitespace-nowrap ${STATUS[row.status][1]}`}>{STATUS[row.status][0]}</Badge></TableCell>
                      <TableCell className="max-w-56 truncate">{row.values.email || "—"}</TableCell>
                      <TableCell>{[row.values.first_name, row.values.last_name].filter(Boolean).join(" ") || "—"}</TableCell>
                      <TableCell>{row.values.role || title("staff")}</TableCell>
                      <TableCell>{row.values.department || "—"}{row.new_department && <span className="ml-2 text-xs text-muted-foreground">(new)</span>}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{row.reason}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-5 pt-6">
              {counts.new_departments.length > 0 && (
                <div className="flex items-start justify-between gap-4 rounded-lg border p-4">
                  <div className="space-y-1"><Label htmlFor="create-departments">Create {counts.new_departments.length} new {counts.new_departments.length === 1 ? "department" : "departments"}</Label>
                    <p className="text-sm text-muted-foreground">{counts.new_departments.join(", ")}. {createDepartments ? "They're added to Departments as the invitations go out." : "Off: those people are invited without a department."}</p></div>
                  <Switch id="create-departments" checked={createDepartments} disabled={busy} onCheckedChange={setCreateDepartments} />
                </div>
              )}
              {progress && (
                <div className="space-y-2" role="status"><Progress value={progress.total ? (progress.done / progress.total) * 100 : 0} aria-label="Sending invitations" /><p className="text-sm tabular-nums text-muted-foreground">Sent {progress.done} of {progress.total}. Keep this page open.</p></div>
              )}
              <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
                <Button variant="outline" className="min-h-11" disabled={busy} onClick={() => setStep(1)}>Back to columns</Button>
                <Button className="min-h-11 gap-2" disabled={busy || !counts.ready} onClick={() => void send()}>{busy && progress && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}Send {counts.ready} {counts.ready === 1 ? "invitation" : "invitations"}</Button>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
