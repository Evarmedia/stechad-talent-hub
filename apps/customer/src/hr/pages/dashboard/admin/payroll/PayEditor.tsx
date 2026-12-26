import { useRef, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@stechad/ui/button";
import { Checkbox } from "@stechad/ui/checkbox";
import { Label } from "@stechad/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@stechad/ui/sheet";
import { Switch } from "@stechad/ui/switch";
import { notify } from "@stechad/ui/sonner";
import api from "@stechad/platform-client/apiService";
import { money } from "@stechad/platform-client/contracts/billing";
import { getErrorMessage } from "@stechad/platform-client/errors";
import TextField from "../../../../components/TextField";
import { isStale } from "../../../../hooks/usePayroll";
import { fromMinor, splitGross, splitParts, toMinor } from "../../../../lib/money";
import { lastDayPassed } from "../../../../lib/payMonths";
import type { OrganizationPay, PayrollPerson, PaySetup, RecurringItem } from "./types";

// The exact values the server accepts.
const STATES = ["Abia", "Adamawa", "Akwa Ibom", "Anambra", "Bauchi", "Bayelsa", "Benue", "Borno", "Cross River", "Delta", "Ebonyi", "Edo", "Ekiti", "Enugu", "FCT Abuja", "Gombe", "Imo", "Jigawa", "Kaduna", "Kano", "Katsina", "Kebbi", "Kogi", "Kwara", "Lagos", "Nasarawa", "Niger", "Ogun", "Ondo", "Osun", "Oyo", "Plateau", "Rivers", "Sokoto", "Taraba", "Yobe", "Zamfara"];
const blank: PaySetup = { gross_minor: 0, included: true, paid_outside: false, annual_rent_minor: 0, nhf_enabled: false, tax_state: null, tax_id: null, pension_provider: null, pension_pin: null, recurring_items: [], pay_from: null, pay_until: null, revision: 0 };
// Amounts are edited as text and become kobo only when saving.
type Form = Omit<PaySetup, "gross_minor" | "annual_rent_minor" | "recurring_items"> & { gross: string; rent: string; items: (Omit<RecurringItem, "amount_minor"> & { amount: string })[] };
const text = (minor: number) => minor ? fromMinor(minor) : "";
const formOf = (setup: PaySetup | null): Form => {
  const { gross_minor, annual_rent_minor, recurring_items, ...rest } = setup || blank;
  return { ...rest, gross: text(gross_minor), rent: text(annual_rent_minor), items: recurring_items.map(({ amount_minor, ...item }) => ({ ...item, amount: text(amount_minor) })) };
};
const amount = (value: string) => value.trim() ? toMinor(value) : 0;
const wrong = "Enter an amount in naira, like 350,000.50, up to 1,000,000,000.";
// Problems by input id, in the order the inputs appear, so focus goes to the first one.
const check = (form: Form) => {
  const problems: [string, string][] = [];
  if (amount(form.gross) === null) problems.push(["pay-gross", wrong]);
  // The browser reports a half-typed or impossible date (31 February) as empty, which would clear the saved one unnoticed.
  for (const id of ["pay-from", "pay-until"]) if ((document.getElementById(id) as HTMLInputElement | null)?.validity.badInput) problems.push([id, "This isn't a real date. Correct it, or clear it."]);
  if (form.pay_from && form.pay_until && form.pay_until < form.pay_from) problems.push(["pay-until", "The last day is before the first day."]);
  for (const item of form.items) {
    if (!item.label.trim()) problems.push([`pay-item-${item.id}`, "Enter a name."]);
    if (!amount(item.amount)) problems.push([`pay-item-${item.id}-amount`, "Enter an amount above 0, up to 1,000,000,000."]);
  }
  if (amount(form.rent) === null) problems.push(["pay-rent", wrong]);
  return problems;
};

type Props = { person: PayrollPerson; organization: OrganizationPay | null; readOnly: boolean; list: { loading: boolean; error: string; reload: () => void }; onSaved: (setup: PaySetup) => void; onClose: () => void };
export default function PayEditor({ person, organization, readOnly, list, onSaved, onClose }: Props) {
  const [loaded, setLoaded] = useState(person.setup), [form, setForm] = useState(() => formOf(person.setup));
  const [errors, setErrors] = useState<Record<string, string>>({}), [failed, setFailed] = useState(""), [stale, setStale] = useState(false), [busy, setBusy] = useState(false);
  const addItem = useRef<HTMLButtonElement>(null), trigger = useRef(document.activeElement as HTMLElement | null);
  // "Load the latest" refreshes the list; a new revision of this person replaces what was typed.
  if (loaded?.revision !== person.setup?.revision) { setLoaded(person.setup); setForm(formOf(person.setup)); setErrors({}); setFailed(""); setStale(false); }
  const set = (change: Partial<Form>) => setForm(current => ({ ...current, ...change }));
  const setItem = (id: string, change: Partial<Form["items"][number]>) => setForm(current => ({ ...current, items: current.items.map(item => item.id === id ? { ...item, ...change } : item) }));
  const add = (kind: RecurringItem["kind"]) => {
    const id = crypto.randomUUID();
    set({ items: [...form.items, { id, kind, label: "", amount: "", taxable: kind === "allowance" }] });
    setTimeout(() => document.getElementById(`pay-item-${id}`)?.focus());
  };
  // Large amounts are easier to check with separators, so a valid one is tidied when the person leaves the field.
  const naira = (id: string, value: string, onChange: (value: string) => void) => ({ id, value, prefix: "₦", inputMode: "decimal" as const, autoComplete: "off", className: "tabular-nums", error: errors[id], onChange: (event: React.ChangeEvent<HTMLInputElement>) => onChange(event.target.value), onBlur: () => { const minor = toMinor(value); if (minor !== null) onChange(fromMinor(minor)); } });
  const line = (id: string, key: "tax_id" | "pension_provider" | "pension_pin" | "pay_from" | "pay_until") => ({ id, value: form[key] || "", error: errors[id], onChange: (event: React.ChangeEvent<HTMLInputElement>) => set({ [key]: event.target.value || null }) });
  const save = async (event: React.FormEvent) => {
    event.preventDefault(); if (busy) return;
    const problems = check(form);
    setErrors(Object.fromEntries(problems)); setFailed("");
    if (problems.length) { document.getElementById(problems[0][0])?.focus(); return; }
    const { gross, rent, items, ...rest } = form;
    setBusy(true);
    try {
      const response = await api.put("payroll/people", person.user_id, {
        ...rest, gross_minor: amount(gross), annual_rent_minor: amount(rent),
        tax_id: rest.tax_id?.trim() || null, pension_provider: rest.pension_provider?.trim() || null, pension_pin: rest.pension_pin?.trim() || null,
        recurring_items: items.map(({ amount: value, ...item }) => ({ ...item, label: item.label.trim(), amount_minor: amount(value) })),
      });
      notify.success(`Pay saved for ${person.name}.`); onSaved(response.data);
    } catch (cause) { if (isStale(cause)) setStale(true); else setFailed(getErrorMessage(cause)); }
    finally { setBusy(false); }
  };
  const gross = amount(form.gross), parts = organization && gross ? splitGross(gross, organization.split) : null;
  const heading = "text-sm font-semibold", passed = !person.left && lastDayPassed(person.setup?.pay_until), needsLastDay = passed || (person.left && !person.setup?.pay_until);
  return <Sheet open onOpenChange={open => { if (!open && !busy) onClose(); }}>
    {/* A stray click beside the sheet must not throw away typed pay details; Escape, Close and Cancel still do. */}
    <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-xl" onInteractOutside={event => event.preventDefault()}
      onOpenAutoFocus={event => { if (needsLastDay && !readOnly) { event.preventDefault(); document.getElementById("pay-until")?.focus(); } }}
      onCloseAutoFocus={event => { event.preventDefault(); if (trigger.current?.isConnected) trigger.current.focus(); else document.querySelector<HTMLElement>("h1")?.focus(); }}>
      <SheetHeader className="border-b p-4 pr-12 text-left md:px-6"><SheetTitle>Pay for {person.name}</SheetTitle><SheetDescription>{[person.employee_id, person.job_title, person.department].filter(Boolean).join(" · ") || person.email}</SheetDescription></SheetHeader>
      <form noValidate onSubmit={event => void save(event)} className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 overflow-y-auto"><fieldset disabled={readOnly || busy} className={`min-w-0 divide-y px-4 md:px-6 [&>section]:space-y-4 [&>section]:py-5 ${readOnly ? "[&_:disabled]:opacity-100" : ""}`}>
          <section aria-labelledby="pay-basics"><h3 id="pay-basics" className={heading}>Monthly pay</h3>
            <TextField label="Gross pay a month" {...naira("pay-gross", form.gross, value => set({ gross: value }))} hint={readOnly ? "Before tax and pension." : "Before tax and pension. Leave blank until you know it."} />
            {parts && organization && <dl aria-label="How the gross pay is split" className="grid grid-cols-2 gap-px overflow-hidden rounded-md border bg-border sm:grid-cols-4">{splitParts.map(([key, label]) => <div key={key} className="bg-muted px-3 py-2"><dt className="text-xs text-muted-foreground">{label} {fromMinor(organization.split[key])}%</dt><dd className="text-sm font-medium tabular-nums">{money(parts[key])}</dd></div>)}</dl>}
            <div className="flex items-start gap-3"><Switch id="pay-included" checked={form.included} aria-describedby="pay-included-note" onCheckedChange={included => set({ included })} /><div><Label htmlFor="pay-included">Include in payroll</Label><p id="pay-included-note" className="mt-1 text-xs text-muted-foreground">Off leaves them out of every new payroll. Their details are kept.</p></div></div>
            <div className="flex items-start gap-3"><Switch id="pay-outside" checked={form.paid_outside} aria-describedby="pay-outside-note" onCheckedChange={paid_outside => set({ paid_outside })} /><div><Label htmlFor="pay-outside">Paid outside Stechad</Label><p id="pay-outside-note" className="mt-1 text-xs text-muted-foreground">They get a payslip and appear in reports, but you pay them yourself.</p></div></div>
          </section>
          <section aria-labelledby="pay-dates"><h3 id="pay-dates" className={heading}>{person.left || passed ? "Last day of pay" : "Part months"}</h3>
            {passed && <p id="pay-left-note" className="rounded-md border border-amber-600/40 bg-amber-50 p-3 text-sm">Their last day of pay has passed, so new payrolls leave them out. If they still work here, clear it or set a later one.</p>}
            {person.left && <div id="pay-left-note" className="space-y-1 rounded-md border border-amber-600/40 bg-amber-50 p-3 text-sm"><p className="font-medium">{person.name} has left.</p><p>Set the last day you pay them for, so their final month is right. To leave them out instead, turn off Include in payroll above.</p>{person.bank.status === "missing" && !form.paid_outside && <p>They can't add a bank account any more. If you pay them yourself, turn on Paid outside Stechad.</p>}</div>}
            <div className="grid gap-4 sm:grid-cols-2"><TextField label="First day paid" type="date" {...line("pay-from", "pay_from")} /><TextField label="Last day paid" type="date" aria-describedby={person.left || passed ? "pay-left-note" : undefined} {...line("pay-until", "pay_until")} /></div>
            <p className="text-xs text-muted-foreground">Only for someone who joins or leaves during a month: that month is paid by calendar days. Otherwise leave both blank.</p>
          </section>
          <section aria-labelledby="pay-items"><div><h3 id="pay-items" className={heading}>Every month on top of gross</h3><p className="mt-1 text-xs text-muted-foreground">Allowances are added, deductions are taken from take-home pay. Part months don't reduce them.</p></div>
            {form.items.length > 0 && <ul className="space-y-3">{form.items.map(item => { const id = `pay-item-${item.id}`, kind = item.kind === "allowance" ? "Allowance" : "Deduction"; return <li key={item.id} className="space-y-3 rounded-md border p-3">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 sm:grid-cols-[minmax(0,1fr)_10rem_auto]">
                <TextField id={id} label={`${kind} name`} maxLength={80} value={item.label} error={errors[id]} onChange={event => setItem(item.id, { label: event.target.value })} />
                <div className="col-span-2 row-start-2 sm:col-span-1 sm:row-start-auto"><TextField label="Amount a month" {...naira(`${id}-amount`, item.amount, value => setItem(item.id, { amount: value }))} /></div>
                {!readOnly && <Button type="button" size="icon" variant="ghost" className="mt-[1.875rem] sm:col-start-3" aria-label={`Remove ${item.label || kind.toLowerCase()}`} onClick={() => { set({ items: form.items.filter(other => other.id !== item.id) }); addItem.current?.focus(); }}><Trash2 aria-hidden="true" /></Button>}
              </div>
              {item.kind === "allowance" && <div className="flex items-center gap-2"><Checkbox id={`${id}-taxable`} checked={item.taxable} onCheckedChange={checked => setItem(item.id, { taxable: checked === true })} /><Label htmlFor={`${id}-taxable`} className="font-normal">Taxable</Label></div>}
            </li>; })}</ul>}
            {!readOnly ? <div className="flex flex-wrap gap-2"><Button ref={addItem} type="button" size="sm" variant="outline" disabled={form.items.length >= 20} onClick={() => add("allowance")}><Plus aria-hidden="true" />Add allowance</Button><Button type="button" size="sm" variant="outline" disabled={form.items.length >= 20} onClick={() => add("deduction")}><Plus aria-hidden="true" />Add deduction</Button></div> : !form.items.length && <p className="text-sm text-muted-foreground">None.</p>}
          </section>
          <section aria-labelledby="pay-tax"><h3 id="pay-tax" className={heading}>Tax (PAYE)</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5"><Label htmlFor="pay-state">State they live in</Label><select id="pay-state" className="h-10 w-full px-3 text-sm" aria-describedby="pay-state-note" value={form.tax_state || ""} onChange={event => set({ tax_state: event.target.value || null })}><option value="">Not set</option>{STATES.map(state => <option key={state}>{state}</option>)}</select><p id="pay-state-note" className="text-xs text-muted-foreground">Their PAYE goes to this state.</p></div>
              <TextField label="Tax ID" maxLength={40} autoComplete="off" {...line("pay-tax-id", "tax_id")} />
            </div>
            <TextField label="Rent they pay a year" {...naira("pay-rent", form.rent, value => set({ rent: value }))} hint="Lowers their tax: 20% of rent, up to ₦500,000 a year. Ask for proof." />
          </section>
          <section aria-labelledby="pay-pension"><div><h3 id="pay-pension" className={heading}>Pension and housing fund</h3>{organization?.pension_enabled === false && <p className="mt-1 text-xs text-muted-foreground">Pension is off in Payroll settings, so none is deducted.</p>}</div>
            <div className="grid gap-4 sm:grid-cols-2"><TextField label="Pension provider (PFA)" maxLength={120} autoComplete="off" {...line("pay-provider", "pension_provider")} /><TextField label="Pension PIN (RSA)" maxLength={40} autoComplete="off" placeholder="PEN…" {...line("pay-pin", "pension_pin")} /></div>
            <div className="flex items-start gap-3"><Switch id="pay-nhf" checked={form.nhf_enabled} aria-describedby="pay-nhf-note" onCheckedChange={nhf_enabled => set({ nhf_enabled })} /><div><Label htmlFor="pay-nhf">National Housing Fund (NHF)</Label><p id="pay-nhf-note" className="mt-1 text-xs text-muted-foreground">Deducts 2.5% of basic pay.</p></div></div>
          </section>
        </fieldset></div>
        <div className="space-y-3 border-t bg-background p-4 md:px-6">
          {stale && <div role="alert" className="space-y-2 rounded-md border border-amber-600/40 bg-amber-50 p-3 text-sm"><p className="font-medium">Someone else changed this person's pay while you were editing.</p><p>Nothing was saved. Load the latest details, then make your change again.</p>{list.error && <p className="text-destructive">{list.error}</p>}<Button type="button" size="sm" variant="outline" disabled={list.loading} onClick={list.reload}>{list.loading ? "Loading…" : "Load the latest"}</Button></div>}
          {failed && <p role="alert" className="text-sm text-destructive">{failed}</p>}
          {Object.keys(errors).length > 0 && <p role="alert" className="text-sm text-destructive">Check the highlighted {Object.keys(errors).length === 1 ? "field" : "fields"}.</p>}
          <div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={busy} onClick={onClose}>{readOnly ? "Close" : "Cancel"}</Button>{!readOnly && <Button disabled={busy || stale} aria-busy={busy}>{busy ? "Saving…" : "Save pay"}</Button>}</div>
        </div>
      </form>
    </SheetContent>
  </Sheet>;
}
