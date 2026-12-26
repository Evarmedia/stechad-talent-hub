import { useRef, useState } from "react";
import { Badge } from "@stechad/ui/badge";
import { Button } from "@stechad/ui/button";
import { Label } from "@stechad/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@stechad/ui/sheet";
import { Switch } from "@stechad/ui/switch";
import { notify } from "@stechad/ui/sonner";
import api from "@stechad/platform-client/apiService";
import { date, money } from "@stechad/platform-client/contracts/billing";
import { getErrorMessage } from "@stechad/platform-client/errors";
import PayslipPdf from "../../../../components/PayslipPdf";
import TextField from "../../../../components/TextField";
import { isStale } from "../../../../hooks/usePayroll";
import { monthName } from "../../../../lib/payMonths";
import Ledger from "./Ledger";
import PayItems from "./PayItems";
import PaymentStatus from "./PaymentStatus";
import { itemForms, itemProblems, itemsToSend } from "./payItems";
import TaxWorking from "./TaxWorking";
import type { PayrollRun, Payslip } from "./types";

const formOf = ({ paid_outside, days_override, one_off_items }: Payslip) => ({ paid_outside, days: days_override === null ? "" : String(days_override), items: itemForms(one_off_items) });
const section = "space-y-3 py-5", heading = "text-sm font-semibold";

type Props = { run: PayrollRun; payslip: Payslip; editable: boolean; again: boolean; latest: { loading: boolean; error: string; reload: () => void }; onSaved: (run: PayrollRun) => void; onClose: () => void };
// One person's payslip: every line, how the tax was worked out, and in a draft what is different this month.
export default function PayslipSheet({ run, payslip: newest, editable, again, latest, onSaved, onClose }: Props) {
  const [held, setHeld] = useState(newest), [form, setForm] = useState(() => formOf(newest));
  const [errors, setErrors] = useState<Record<string, string>>({}), [failed, setFailed] = useState(""), [stale, setStale] = useState(false), [replace, setReplace] = useState(false), [busy, setBusy] = useState(false);
  const summary = useRef<HTMLDivElement>(null);
  // Once nothing can be changed there is nothing typed to keep, and a payment moves without a new version of the payslip.
  const payslip = editable || held.revision > newest.revision ? held : newest;
  const changed = editable && JSON.stringify(form) !== JSON.stringify(formOf(payslip));
  const show = (next: Payslip) => { setHeld(next); setForm(formOf(next)); setErrors({}); setStale(false); setReplace(false); };
  // A newer payslip arrives when the page reloads. It replaces what was typed only when "Load the latest" asked for it, or when nothing can be changed any more: then only the real pay may show, with why nothing was saved.
  if (newest.revision > held.revision && (!changed || replace)) { if (stale && !editable) setFailed("Nothing was saved, because this payroll is no longer a draft."); show(newest); }
  const set = (change: Partial<typeof form>) => setForm(current => ({ ...current, ...change }));
  const save = async (event: React.FormEvent) => {
    event.preventDefault(); if (busy) return;
    const days = form.days.trim(), wrongDays = days !== "" && !(/^\d{1,2}$/.test(days) && Number(days) <= payslip.days.in_month);
    const problems: [string, string][] = [...(wrongDays ? [["payslip-days", `Enter a whole number from 0 to ${payslip.days.in_month}, or leave it blank.`] as [string, string]] : []), ...itemProblems(form.items)];
    setErrors(Object.fromEntries(problems)); setFailed("");
    if (problems.length) { document.getElementById(problems[0][0])?.focus(); return; }
    setBusy(true);
    try {
      const response = await api.put(`payroll/runs/${run.id}/payslips`, payslip.id, { one_off_items: itemsToSend(form.items), days_override: days === "" ? null : Number(days), paid_outside: form.paid_outside, revision: payslip.revision });
      show(response.data.payslip); onSaved(response.data.run); notify.success(`Payslip saved for ${payslip.name}.`);
      summary.current?.focus(); // the new figures are at the top
    } catch (cause) {
      const code = (cause as { code?: string } | null)?.code;
      if (isStale(cause)) setStale(true);
      else setFailed(code === "PAYROLL_PAYSLIP_NOT_FOUND" ? `${payslip.name} is no longer in this payroll.` : getErrorMessage(cause));
      // What the page shows is out of date, whatever happens to the typed changes.
      if (["PAYROLL_CHANGED", "PAYROLL_WRONG_STATUS", "PAYROLL_PAYSLIP_NOT_FOUND"].includes(code || "")) latest.reload();
    } finally { setBusy(false); }
  };
  const { days, bank } = payslip, month = monthName(run.period);
  const fact = "min-w-0 bg-muted px-3 py-2", term = "text-xs text-muted-foreground";
  return <Sheet open onOpenChange={open => { if (!open && !busy) onClose(); }}>
    {/* A stray click beside the sheet must not throw away typed changes. */}
    <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-xl" onInteractOutside={event => { if (changed || busy) event.preventDefault(); }}>
      <SheetHeader className="border-b p-4 pr-12 text-left md:px-6"><SheetTitle className="break-words">Payslip for {payslip.name}{payslip.left && <Badge variant="outline" className="ml-2 align-middle">Left</Badge>}</SheetTitle><SheetDescription>{[month, payslip.employee_id, payslip.job_title].filter(Boolean).join(" · ")}</SheetDescription></SheetHeader>
      <form noValidate onSubmit={event => void save(event)} className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 divide-y overflow-y-auto px-4 md:px-6">
          <section aria-label="Summary" className={section}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div ref={summary} tabIndex={-1} className="min-w-0 scroll-mt-5 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><p className="text-sm text-muted-foreground">Take-home pay</p><p className={`break-words text-2xl font-semibold tabular-nums ${payslip.net_minor < 0 ? "text-destructive" : ""}`}>{money(payslip.net_minor)}</p></div>
              <PayslipPdf path={`payroll/payslips/${payslip.id}/pdf`} name={`Payslip ${payslip.name} ${month}`} of={`of ${payslip.name}'s payslip`} />
            </div>
            <dl className="grid gap-px overflow-hidden rounded-md border bg-border sm:grid-cols-2">
              <div className={fact}><dt className={term}>Days paid</dt><dd className="text-sm font-medium tabular-nums">{days.employed} of {days.in_month}</dd></div>
              <div className={fact}><dt className={term}>{payslip.paid_at ? `Paid ${date(payslip.paid_at)}` : payslip.payment?.status === "failed" ? "Account" : "Paid into"}</dt><dd className="break-words text-sm font-medium">{payslip.paid_outside ? "Paid outside Stechad" : bank ? <>{bank.bank_name} <span className="whitespace-nowrap tabular-nums">•••• {bank.last4}</span><span className="block text-xs font-normal">{bank.account_name}</span></> : <span className="text-amber-700">No bank account yet</span>}</dd></div>
              {payslip.payment && <div className={`${fact} sm:col-span-2`}><dt className={term}>Payment</dt><dd className="mt-1"><PaymentStatus payslip={payslip} again={again} /></dd></div>}
            </dl>
          </section>
          <section aria-labelledby="payslip-lines" className={section}><h3 id="payslip-lines" className={heading}>This month's pay</h3>
            <Ledger label="Earnings" rows={[...payslip.earnings.map(line => ({ label: line.label, note: line.key === "one_off" ? line.taxable ? "One-off" : "One-off, not taxed" : line.taxable ? undefined : "Not taxed", amount: line.amount_minor })), { label: "Gross pay", amount: payslip.gross_minor, total: true }]} />
            {/* The server words these for the person ("your 8%"); here HR reads them. */}
            <Ledger label="Deductions" rows={[...payslip.deductions.map(line => ({ label: line.label.replace("(your ", "("), note: line.key === "one_off" ? "One-off" : undefined, amount: 0 - line.amount_minor })), { label: "Take-home pay", amount: payslip.net_minor, total: true }]} />
            {payslip.pension_employer_minor > 0 && <p className="text-xs text-muted-foreground">The organization also pays {money(payslip.pension_employer_minor)} into their pension, on top of gross pay.</p>}
          </section>
          {editable && <section aria-labelledby="payslip-edit"><fieldset disabled={busy} className={`min-w-0 ${section}`}>
            <div><h3 id="payslip-edit" className={heading}>Only for {month}</h3><p className="mt-1 text-xs text-muted-foreground">Their monthly pay stays the same. Save to work the payslip out again.</p></div>
            <div className="flex items-start gap-3"><Switch id="payslip-outside" checked={form.paid_outside} aria-describedby="payslip-outside-note" onCheckedChange={paid_outside => set({ paid_outside })} /><div><Label htmlFor="payslip-outside">Paid outside Stechad</Label><p id="payslip-outside-note" className="mt-1 text-xs text-muted-foreground">They get a payslip, but you pay them yourself.</p></div></div>
            <div className="max-w-xs"><TextField id="payslip-days" label="Days to pay" inputMode="numeric" autoComplete="off" maxLength={2} className="tabular-nums" value={form.days} error={errors["payslip-days"]} hint={`Leave blank to use their first and last day of pay. ${month} has ${days.in_month} days.`} onChange={event => set({ days: event.target.value })} /></div>
            <div><h4 className="text-sm font-medium">One-off pay and deductions</h4><p className="mt-1 text-xs text-muted-foreground">Like a bonus, or a day's pay taken back.</p></div>
            <PayItems items={form.items} errors={errors} onChange={items => set({ items })} />
          </fieldset></section>}
          <section aria-labelledby="payslip-tax" className={section}><h3 id="payslip-tax" className={heading}>How the tax was worked out</h3><TaxWorking payslip={payslip} /></section>
          <section aria-labelledby="payslip-details" className={section}><h3 id="payslip-details" className={heading}>Details on this payslip</h3>
            <dl className="grid gap-3 text-sm sm:grid-cols-2">{([["Full monthly pay", money(payslip.monthly_gross_minor)], ["PAYE goes to", payslip.tax_state], ["Tax ID", payslip.tax_id], ["Pension provider (PFA)", payslip.pension_provider], ["Pension PIN (RSA)", payslip.pension_pin]] as const).map(([label, value]) => <div key={label} className="min-w-0"><dt className={term}>{label}</dt><dd className={`break-words tabular-nums ${value ? "" : "text-muted-foreground"}`}>{value || "Not set"}</dd></div>)}</dl>
          </section>
        </div>
        <div className="space-y-3 border-t bg-background p-4 md:px-6">
          {stale && <div role="alert" className="space-y-2 rounded-md border border-amber-600/40 bg-amber-50 p-3 text-sm"><p className="font-medium">Someone else changed this payslip while you were editing.</p><p>Nothing was saved. Load the latest payslip, then make your change again.</p>{latest.error && <p className="text-destructive">{latest.error}</p>}<Button type="button" size="sm" variant="outline" disabled={latest.loading} onClick={() => { setReplace(true); latest.reload(); }}>{latest.loading ? "Loading…" : "Load the latest"}</Button></div>}
          {failed && <p role="alert" className="text-sm text-destructive">{failed}</p>}
          {Object.keys(errors).length > 0 && <p role="alert" className="text-sm text-destructive">Check the highlighted {Object.keys(errors).length === 1 ? "field" : "fields"}.</p>}
          <div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={busy} onClick={onClose}>{editable && changed ? "Cancel" : "Close"}</Button>{editable && <Button disabled={busy || stale || !changed} aria-busy={busy}>{busy ? "Saving…" : "Save payslip"}</Button>}</div>
        </div>
      </form>
    </SheetContent>
  </Sheet>;
}
