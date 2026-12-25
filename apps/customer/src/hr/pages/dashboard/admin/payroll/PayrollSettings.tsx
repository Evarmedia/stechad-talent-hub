import { useState } from "react";
import { Button } from "@stechad/ui/button";
import { Label } from "@stechad/ui/label";
import { Switch } from "@stechad/ui/switch";
import { notify } from "@stechad/ui/sonner";
import api from "@stechad/platform-client/apiService";
import { getErrorMessage } from "@stechad/platform-client/errors";
import ServerDataState from "../../../../../components/ServerDataState";
import { useRemoteData } from "../../../../../hooks/useRemoteData";
import TextField from "../../../../components/TextField";
import { isStale, usePayroll } from "../../../../hooks/usePayroll";
import { fromMinor, splitParts, toMinor, type Split } from "../../../../lib/money";
import type { OrganizationPay } from "./types";

const formOf = ({ split, pension_enabled, payday }: OrganizationPay) => ({ split: { basic: fromMinor(split.basic), housing: fromMinor(split.housing), transport: fromMinor(split.transport), other: fromMinor(split.other) }, pension_enabled, payday });

function SettingsForm({ settings, remote }: { settings: OrganizationPay; remote: { loading: boolean; error: string; reload: () => void } }) {
  const { data: status } = usePayroll();
  const [saved, setSaved] = useState(settings), [form, setForm] = useState(() => formOf(settings));
  const [busy, setBusy] = useState(false), [failed, setFailed] = useState(""), [stale, setStale] = useState(false);
  if (settings.revision > saved.revision) { setSaved(settings); setForm(formOf(settings)); setStale(false); setFailed(""); }
  const points = splitParts.map(([key]) => toMinor(form.split[key]));
  const total = points.reduce<number>((sum, value) => sum + (value || 0), 0), valid = !points.includes(null) && total === 10000;
  const changed = JSON.stringify(form) !== JSON.stringify(formOf(saved));
  const save = async (event: React.FormEvent) => {
    event.preventDefault(); if (busy) return;
    // Every part is part of the total, so focus goes to the first unreadable one, or to the first part.
    if (!valid) { document.getElementById(`split-${splitParts[Math.max(0, points.indexOf(null))][0]}`)?.focus(); return; }
    setBusy(true); setFailed("");
    try {
      const response = await api.putNoId("payroll/settings", { split: Object.fromEntries(splitParts.map(([key], index) => [key, points[index]])) as Split, pension_enabled: form.pension_enabled, payday: form.payday, revision: saved.revision });
      setSaved(response.data); setForm(formOf(response.data)); notify.success("Payroll settings saved.");
    } catch (cause) { if (isStale(cause)) setStale(true); else setFailed(getErrorMessage(cause)); }
    finally { setBusy(false); }
  };
  return <form noValidate onSubmit={event => void save(event)} className="max-w-2xl space-y-6 rounded-lg border p-4 md:p-6">
    <fieldset disabled={!status?.can_prepare || busy} className={`min-w-0 space-y-6 ${status?.can_prepare ? "" : "[&_:disabled]:opacity-100"}`}>
      {!status?.can_prepare && <p className="text-sm text-muted-foreground">Only people who prepare payroll can change these settings.</p>}
      <section aria-labelledby="split-title" className="space-y-4"><div><h2 id="split-title" className="text-lg font-semibold">How gross pay is split</h2><p className="mt-1 text-sm text-muted-foreground">Used for everyone's payslip. The four parts must add up to 100%.</p></div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">{splitParts.map(([key, label], index) => <TextField key={key} id={`split-${key}`} label={label} suffix="%" inputMode="decimal" autoComplete="off" className="tabular-nums" value={form.split[key]} error={points[index] === null ? "Enter a number." : undefined} aria-describedby="split-total" onChange={event => setForm(current => ({ ...current, split: { ...current.split, [key]: event.target.value } }))} />)}</div>
        <p id="split-total" role="status" className={`text-sm tabular-nums ${valid ? "text-muted-foreground" : "font-medium text-destructive"}`}>Total {fromMinor(total)}%{total < 10000 ? `, ${fromMinor(10000 - total)}% still to share out` : total > 10000 ? `, ${fromMinor(total - 10000)}% too much` : ""}</p>
        <p className="text-xs text-muted-foreground">Pension is worked out from basic, housing and transport. The National Housing Fund is worked out from basic.</p>
      </section>
      <section aria-labelledby="pension-title" className="space-y-3 border-t pt-6"><h2 id="pension-title" className="text-lg font-semibold">Pension</h2>
        <div className="flex items-start gap-3"><Switch id="payroll-pension" checked={form.pension_enabled} aria-describedby="payroll-pension-note" onCheckedChange={pension_enabled => setForm(current => ({ ...current, pension_enabled }))} /><div><Label htmlFor="payroll-pension">Work out pension</Label><p id="payroll-pension-note" className="mt-1 text-xs text-muted-foreground">Takes 8% from each person and adds 10% from the organization.</p></div></div>
      </section>
      <section aria-labelledby="payday-title" className="space-y-3 border-t pt-6"><h2 id="payday-title" className="text-lg font-semibold">Payday</h2>
        <div className="space-y-1.5"><Label htmlFor="payday">Day of the month</Label><select id="payday" className="block h-10 w-24 px-3 text-sm" value={form.payday} aria-describedby="payday-note" onChange={event => setForm(current => ({ ...current, payday: Number(event.target.value) }))}>{Array.from({ length: 31 }, (_, index) => <option key={index + 1}>{index + 1}</option>)}</select><p id="payday-note" className="text-xs text-muted-foreground">The day you normally pay people.</p></div>
      </section>
    </fieldset>
    {stale && <div role="alert" className="space-y-2 rounded-md border border-amber-600/40 bg-amber-50 p-3 text-sm"><p className="font-medium">Someone else changed these settings while you were editing.</p><p>Nothing was saved. Load the latest settings, then make your change again.</p>{remote.error && <p className="text-destructive">{remote.error}</p>}<Button type="button" size="sm" variant="outline" disabled={remote.loading} onClick={remote.reload}>{remote.loading ? "Loading…" : "Load the latest"}</Button></div>}
    {failed && <p role="alert" className="text-sm text-destructive">{failed}</p>}
    {status?.can_prepare && <div className="flex justify-end gap-2 border-t pt-4"><Button type="button" variant="ghost" disabled={!changed || busy} onClick={() => setForm(formOf(saved))}>Discard changes</Button><Button disabled={!changed || busy || stale} aria-busy={busy}>{busy ? "Saving…" : "Save settings"}</Button></div>}
  </form>;
}

export default function PayrollSettings() {
  const remote = useRemoteData<OrganizationPay>("payroll/settings");
  if (!remote.data) return <ServerDataState embedded title="Payroll settings" error={remote.error} onRetry={remote.reload} />;
  return <SettingsForm settings={remote.data} remote={remote} />;
}
