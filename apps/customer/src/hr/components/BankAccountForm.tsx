import { useEffect, useState } from "react";
import { Button } from "@stechad/ui/button";
import { Label } from "@stechad/ui/label";
import api from "@stechad/platform-client/apiService";
import { getErrorMessage } from "@stechad/platform-client/errors";
import { useRemoteData } from "../../hooks/useRemoteData";
import TextField from "./TextField";

type Props = { choose: string; note: string; action: string; autoFocus?: boolean; onSave: (account: { bank_code: string; account_number: string }) => Promise<void>; onCancel?: () => void;
  // Whether something is filled in that isn't saved. Also false once this form goes.
  onTyped?: (typed: boolean) => void };
// A Nigerian bank account: a bank, ten digits, and the bank's own name for it before anything can be saved.
// The server looks the name up again when it saves. onSave throws to keep the form open with its message.
export default function BankAccountForm({ choose, note, action, autoFocus, onSave, onCancel, onTyped }: Props) {
  const banks = useRemoteData<{ code: string; name: string }[]>("payroll/banks");
  const [bank, setBank] = useState(""), [number, setNumber] = useState("");
  const [found, setFound] = useState(""), [lookup, setLookup] = useState(""), [again, setAgain] = useState(0);
  const [busy, setBusy] = useState(false), [failed, setFailed] = useState("");
  const complete = Boolean(bank) && number.length === 10, typed = Boolean(bank || number);
  useEffect(() => { onTyped?.(typed); return () => onTyped?.(false); }, [onTyped, typed]);
  // The name appears as soon as the bank and ten digits are in, so a wrong digit is caught before saving.
  useEffect(() => {
    setFound(""); setLookup(""); setFailed("");
    if (!complete) return;
    let current = true;
    // A short wait, because lookups are limited to 10 a minute and arrow keys step through every bank.
    const timer = setTimeout(() => void api.post("payroll/bank-lookup", { bank_code: bank, account_number: number })
      .then(response => { if (current) setFound(response.data.account_name); })
      .catch(cause => { if (current) setLookup(getErrorMessage(cause)); }), 400);
    return () => { current = false; clearTimeout(timer); };
  }, [complete, bank, number, again]);
  const save = async (event: React.FormEvent) => {
    event.preventDefault(); if (busy || !found) return;
    setBusy(true); setFailed("");
    try { await onSave({ bank_code: bank, account_number: number }); }
    catch (cause) { setFailed(getErrorMessage(cause)); setBusy(false); }
  };
  if (banks.error) return <div role="alert" className="space-y-3 text-sm"><p>Could not load the list of banks. {banks.error}</p><Button type="button" size="sm" variant="outline" onClick={banks.reload}>Try again</Button></div>;
  return <form noValidate onSubmit={event => void save(event)} className="space-y-4">
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-1.5"><Label htmlFor="bank-code">Bank</Label><select id="bank-code" className="h-10 w-full px-3 text-sm" autoFocus={autoFocus} disabled={busy} value={bank} onChange={event => setBank(event.target.value)}><option value="">{banks.data ? choose : "Loading banks…"}</option>{banks.data?.map(item => <option key={item.code} value={item.code}>{item.name}</option>)}</select></div>
      <TextField id="bank-number" label="Account number" hint={`${number.length} of 10 digits`} inputMode="numeric" autoComplete="off" className="font-mono tabular-nums" disabled={busy} value={number} onChange={event => setNumber(event.target.value.replace(/\D/g, "").slice(0, 10))} />
    </div>
    <div aria-live="polite" className="min-h-6 text-sm">
      {found ? <p>Account name: <span className="font-semibold">{found}</span></p> : lookup ? <p className="text-destructive">{lookup} <Button type="button" variant="link" className="h-auto border-0 bg-transparent p-0 underline" onClick={() => setAgain(value => value + 1)}>Check again</Button></p> : complete ? <p className="text-muted-foreground">Checking the account name…</p> : <p className="text-muted-foreground">The account name appears here once both are filled in.</p>}
    </div>
    {found && <p className="text-xs text-muted-foreground">{note}</p>}
    {failed && <p role="alert" className="text-sm text-destructive">{failed}</p>}
    <div className="flex flex-wrap gap-2"><Button disabled={!found || busy} aria-busy={busy}>{busy ? "Saving…" : action}</Button>{onCancel && <Button type="button" variant="outline" disabled={busy} onClick={onCancel}>Cancel</Button>}</div>
  </form>;
}
