import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@stechad/ui/button";
import { Checkbox } from "@stechad/ui/checkbox";
import { Label } from "@stechad/ui/label";
import { notify } from "@stechad/ui/sonner";
import { Textarea } from "@stechad/ui/textarea";
import api from "@stechad/platform-client/apiService";
import { getErrorMessage } from "@stechad/platform-client/errors";
import TextField from "../../../../components/TextField";
import { isStale } from "../../../../hooks/usePayroll";
import { fromMinor } from "../../../../lib/money";
import { checkCompany, checkDirector, companyForm, companyValues, directorForm, directorValues, expectedMinor, REMOVE, type CompanyForm, type DirectorForm, type Problem, type StepKey, type WalletApplication } from "./walletApplication";

export type StepProps = {
  application: WalletApplication;
  // The newest answer from the server, whichever request it came from.
  onApplication: (application: WalletApplication) => void;
  // A change was refused: the page checks whether the application can still be edited.
  onRefused: (cause: unknown) => void;
  // Whether this step holds something the server doesn't have yet. Nothing can be submitted until then.
  onUnsaved: (part: StepKey, unsaved: boolean) => void;
  onNext: () => void; onBack?: () => void;
};
type FormProps<Form> = StepProps & {
  part: "company" | "director"; name: string;
  formOf: (application: WalletApplication) => Form; valuesOf: (form: Form) => object; check: (form: Form) => Problem[];
  children: (form: Form, set: (change: Partial<Form>) => void, errors: Record<string, string>) => ReactNode;
};
const same = (first: unknown, second: unknown) => JSON.stringify(first) === JSON.stringify(second);
// "Replace" with nothing typed after it changes nothing, so an empty text counts the same as none.
const typed = (form: unknown) => JSON.stringify(form, (_, value) => value === "" ? null : value);

// One of the two typed steps. It is saved whole, on its own: what is typed in the other step stays there, unsaved.
function PartForm<Form>({ application, part, name, formOf, valuesOf, check, onApplication, onRefused, onUnsaved, onNext, onBack, children }: FormProps<Form>) {
  const [base, setBase] = useState(application), [form, setForm] = useState(() => formOf(application));
  const [errors, setErrors] = useState<Record<string, string>>({}), [failed, setFailed] = useState(""), [busy, setBusy] = useState(false);
  const unsaved = typed(form) !== typed(formOf(base)), moved = !same(application[part], base[part]);
  const load = (from: WalletApplication) => { setBase(from); setForm(formOf(from)); setErrors({}); setFailed(""); };
  // Someone else saved this step meanwhile. Nothing typed here: show theirs. Otherwise it waits for "Load the latest".
  if (moved && !unsaved) load(application);
  const conflict = moved && unsaved;
  useEffect(() => { onUnsaved(part, unsaved); }, [onUnsaved, part, unsaved]);
  const put = async (current: WalletApplication): Promise<WalletApplication> => (await api.putNoId("payroll/application", { revision: current.revision, company: current.company, director: { ...current.director, bvn: null, nin: null }, [part]: valuesOf(form) })).data;
  const save = async (event: React.FormEvent) => {
    event.preventDefault(); if (busy || conflict) return;
    const problems = check(form);
    setErrors(Object.fromEntries(problems)); setFailed("");
    if (problems.length) { document.getElementById(problems[0][0])?.focus(); return; }
    if (!unsaved) { onNext(); return; }
    setBusy(true);
    try {
      let saved: WalletApplication;
      try { saved = await put(application); }
      catch (cause) {
        if (!isStale(cause)) throw cause;
        const latest: WalletApplication = (await api.get("payroll/application")).data;
        onApplication(latest);
        // They changed another part, such as a document: nothing here is at risk, so save on top of it.
        if (!same(latest[part], base[part])) return;
        saved = await put(latest);
      }
      onApplication(saved); load(saved); notify.success(`${name} saved.`); onNext();
    } catch (cause) { setFailed(getErrorMessage(cause)); onRefused(cause); }
    finally { setBusy(false); }
  };
  return <form noValidate onSubmit={event => void save(event)} className="space-y-5">
    <fieldset disabled={busy} className="min-w-0 space-y-5">{children(form, change => setForm(current => ({ ...current, ...change })), errors)}</fieldset>
    {conflict && <div role="alert" className="space-y-2 rounded-md border border-amber-600/40 bg-amber-50 p-3 text-sm"><p className="font-medium">Someone else changed this step while you were editing.</p><p>Nothing was saved. Load the latest details, then make your change again.</p><Button type="button" size="sm" variant="outline" onClick={() => load(application)}>Load the latest</Button></div>}
    {failed && <p role="alert" className="text-sm text-destructive">{failed}</p>}
    {Object.keys(errors).length > 0 && <p role="alert" className="text-sm text-destructive">Check the highlighted {Object.keys(errors).length === 1 ? "field" : "fields"}.</p>}
    <div className="flex flex-wrap justify-end gap-2 border-t pt-4">{onBack && <Button type="button" variant="outline" disabled={busy} onClick={onBack}>Back</Button>}<Button disabled={busy || conflict} aria-busy={busy}>{busy ? "Saving…" : unsaved ? "Save and continue" : "Continue"}</Button></div>
  </form>;
}

export function CompanyStep(props: StepProps) {
  return <PartForm<CompanyForm> {...props} part="company" name="Company details" formOf={from => companyForm(from.company)} valuesOf={companyValues} check={checkCompany}>{(form, set, errors) => {
    const line = (id: string, key: keyof CompanyForm) => ({ id, value: form[key], error: errors[id], autoComplete: "off", onChange: (event: React.ChangeEvent<HTMLInputElement>) => set({ [key]: event.target.value }) });
    return <>
      <TextField label="Legal name" maxLength={200} hint="Exactly as it is on the CAC certificate." {...line("wallet-legal-name", "legal_name")} />
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField label="RC number" maxLength={20} hint="From the CAC certificate, like RC 1234567." {...line("wallet-rc-number", "rc_number")} />
        <TextField label="Tax ID (TIN)" maxLength={20} inputMode="numeric" className="tabular-nums" {...line("wallet-tin", "tin")} />
      </div>
      <div className="space-y-1.5"><Label htmlFor="wallet-address">Company address</Label><Textarea id="wallet-address" rows={3} maxLength={500} aria-describedby="wallet-address-note" className="text-base md:text-sm" value={form.address} onChange={event => set({ address: event.target.value })} /><p id="wallet-address-note" className="text-xs text-muted-foreground">The same address as on your proof of address.</p></div>
      <TextField label="Expected pay a month" prefix="₦" inputMode="decimal" className="tabular-nums" hint="Roughly what you pay everyone together." {...line("wallet-expected", "expected")} onBlur={() => { const minor = expectedMinor(form.expected); if (minor) set({ expected: fromMinor(minor) }); }} />
    </>;
  }}</PartForm>;
}

export function DirectorStep(props: StepProps) {
  const { director } = props.application;
  return <PartForm<DirectorForm> {...props} part="director" name="Director's details" formOf={from => directorForm(from.director)} valuesOf={directorValues} check={checkDirector}>{(form, set, errors) => {
    const line = (id: string, key: "first_name" | "last_name" | "phone" | "email" | "date_of_birth") => ({ id, value: form[key], error: errors[id], autoComplete: "off", onChange: (event: React.ChangeEvent<HTMLInputElement>) => set({ [key]: event.target.value }) });
    // Typed once. After saving only the last four digits come back, so a stored number can be replaced but not read.
    const number = (key: "bvn" | "nin") => {
      const id = `wallet-${key}`, value = form[key], name = key.toUpperCase(), { set: stored, last4 } = director[key];
      // Another number may mean another director, who hasn't agreed yet.
      const change = (next: string | null, focus: string) => { set({ [key]: next, ...(next === null ? {} : { consent: false }) }); setTimeout(() => document.getElementById(focus)?.focus()); };
      const keep = <Button id={`${id}-keep`} type="button" size="sm" variant="outline" onClick={() => change(null, `${id}-replace`)}>Keep the saved {name}</Button>;
      if (value === null || value === REMOVE) return <div className="min-w-0 space-y-1.5"><span className="text-sm font-medium leading-none">{name}</span><div className="flex min-h-10 flex-wrap items-center gap-x-3 gap-y-1">{value === REMOVE ? <><p className="text-sm">Removed when you save</p>{keep}</>
        : <><p className="text-sm">Saved, ends in <span className="font-mono">{last4}</span></p><div className="flex gap-1"><Button id={`${id}-replace`} type="button" size="sm" variant="outline" onClick={() => change("", id)}>Replace<span className="sr-only"> the {name}</span></Button><Button type="button" size="sm" variant="ghost" onClick={() => change(REMOVE, `${id}-keep`)}>Remove<span className="sr-only"> the {name}</span></Button></div></>}</div></div>;
      return <div className="min-w-0 space-y-1.5"><TextField id={id} label={name} inputMode="numeric" autoComplete="off" className="font-mono tabular-nums" value={value} error={errors[id]} hint={`${value.length} of 11 digits`} onChange={event => set({ [key]: event.target.value.replace(/\D/g, "").slice(0, 11) })} />
        {stored && keep}</div>;
    };
    return <>
      <p className="text-sm text-muted-foreground">FairsurePay opens the wallet with the details of one company director. Give their names as they are on their BVN and NIN.</p>
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField label="First name" maxLength={100} {...line("wallet-first-name", "first_name")} /><TextField label="Last name" maxLength={100} {...line("wallet-last-name", "last_name")} />
        <TextField label="Phone number" type="tel" maxLength={20} hint="11 digits, like 08030000000." {...line("wallet-phone", "phone")} /><TextField label="Email" type="email" maxLength={254} {...line("wallet-email", "email")} />
        <TextField label="Date of birth" type="date" {...line("wallet-birth", "date_of_birth")} />
      </div>
      <section aria-labelledby="wallet-identity" className="space-y-4 border-t pt-5"><div><h4 id="wallet-identity" className="text-sm font-semibold">BVN and NIN</h4><p className="mt-1 max-w-prose text-sm text-muted-foreground">FairsurePay must know who the director is before it opens a wallet, and these numbers are used for nothing else. We keep them encrypted, and nobody can read them here after you save. Once the wallet is open we erase them, except the last four digits.</p></div>
        <div className="grid gap-5 sm:grid-cols-2">{number("bvn")}{number("nin")}</div>
        {(director.bvn.set || director.nin.set) && <p className="text-xs text-muted-foreground">Naming a different director? Replace both numbers too. Replacing or removing a number unticks the director's agreement below.</p>}
      </section>
      <div className="flex items-start gap-2 border-t pt-5"><Checkbox id="wallet-consent" className="mt-0.5" checked={form.consent} onCheckedChange={checked => set({ consent: checked === true })} /><Label htmlFor="wallet-consent" className="leading-5">The director agrees to this, and knows these details go to STECHAD and FairsurePay to open the wallet</Label></div>
    </>;
  }}</PartForm>;
}
