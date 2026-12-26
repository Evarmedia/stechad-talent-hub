import { useState } from "react";
import BankAccountFields, { type FoundAccount } from "@stechad/ui/BankAccountFields";
import { Button } from "@stechad/ui/button";
import { getErrorMessage } from "@stechad/platform-client/errors";

type Props = { choose: string; note: string; action: string; autoFocus?: boolean; onSave: (account: { bank_code: string; account_number: string }) => Promise<void>; onCancel?: () => void;
  // Whether something is filled in that isn't saved. Also false once this form goes.
  onTyped?: (typed: boolean) => void };
// A bank account that can be saved once the bank has named it. The server looks the name up again when it saves.
// onSave throws to keep the form open with its message.
export default function BankAccountForm({ choose, note, action, autoFocus, onSave, onCancel, onTyped }: Props) {
  const [found, setFound] = useState<FoundAccount | null>(null), [busy, setBusy] = useState(false), [failed, setFailed] = useState("");
  const save = async (event: React.FormEvent) => {
    event.preventDefault(); if (busy || !found) return;
    setBusy(true); setFailed("");
    try { await onSave({ bank_code: found.bank_code, account_number: found.account_number }); }
    catch (cause) { setFailed(getErrorMessage(cause)); setBusy(false); }
  };
  return <form noValidate onSubmit={event => void save(event)} className="space-y-4">
    <BankAccountFields path="payroll" choose={choose} autoFocus={autoFocus} disabled={busy} onFound={account => { setFound(account); setFailed(""); }} onTyped={onTyped} />
    {found && <p className="text-xs text-muted-foreground">{note}</p>}
    {failed && <p role="alert" className="text-sm text-destructive">{failed}</p>}
    <div className="flex flex-wrap gap-2"><Button disabled={!found || busy} aria-busy={busy}>{busy ? "Saving…" : action}</Button>{onCancel && <Button type="button" variant="outline" disabled={busy} onClick={onCancel}>Cancel</Button>}</div>
  </form>;
}
