import { useRef } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@stechad/ui/button";
import { Checkbox } from "@stechad/ui/checkbox";
import { Label } from "@stechad/ui/label";
import TextField from "../../../../components/TextField";
import { fromMinor, toMinor } from "../../../../lib/money";
import type { ItemForm } from "./payItems";

type Props = { items: ItemForm[]; errors: Record<string, string>; amountLabel?: string; readOnly?: boolean; onChange: (items: ItemForm[]) => void };
// Named allowances and deductions: every month's on the pay sheet, one month's on a payslip.
export default function PayItems({ items, errors, amountLabel = "Amount", readOnly, onChange }: Props) {
  const addItem = useRef<HTMLButtonElement>(null);
  const setItem = (id: string, change: Partial<ItemForm>) => onChange(items.map(item => item.id === id ? { ...item, ...change } : item));
  const add = (kind: ItemForm["kind"]) => {
    const id = crypto.randomUUID();
    onChange([...items, { id, kind, label: "", amount: "", taxable: kind === "allowance" }]);
    setTimeout(() => document.getElementById(`pay-item-${id}`)?.focus());
  };
  return <>
    {items.length > 0 && <ul className="space-y-3">{items.map(item => { const id = `pay-item-${item.id}`, kind = item.kind === "allowance" ? "Allowance" : "Deduction"; return <li key={item.id} className="space-y-3 rounded-md border p-3">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 sm:grid-cols-[minmax(0,1fr)_10rem_auto]">
        <TextField id={id} label={`${kind} name`} maxLength={80} value={item.label} error={errors[id]} onChange={event => setItem(item.id, { label: event.target.value })} />
        <div className="col-span-2 row-start-2 sm:col-span-1 sm:row-start-auto"><TextField id={`${id}-amount`} label={amountLabel} prefix="₦" inputMode="decimal" autoComplete="off" className="tabular-nums" value={item.amount} error={errors[`${id}-amount`]} onChange={event => setItem(item.id, { amount: event.target.value })} onBlur={() => { const minor = toMinor(item.amount); if (minor !== null) setItem(item.id, { amount: fromMinor(minor) }); }} /></div>
        {!readOnly && <Button type="button" size="icon" variant="ghost" className="mt-[1.875rem] sm:col-start-3" aria-label={`Remove ${item.label || kind.toLowerCase()}`} onClick={() => { onChange(items.filter(other => other.id !== item.id)); addItem.current?.focus(); }}><Trash2 aria-hidden="true" /></Button>}
      </div>
      {item.kind === "allowance" && <div className="flex items-center gap-2"><Checkbox id={`${id}-taxable`} checked={item.taxable} onCheckedChange={checked => setItem(item.id, { taxable: checked === true })} /><Label htmlFor={`${id}-taxable`} className="font-normal">Taxable</Label></div>}
    </li>; })}</ul>}
    {!readOnly ? <div className="flex flex-wrap gap-2"><Button ref={addItem} type="button" size="sm" variant="outline" disabled={items.length >= 20} onClick={() => add("allowance")}><Plus aria-hidden="true" />Add allowance</Button><Button type="button" size="sm" variant="outline" disabled={items.length >= 20} onClick={() => add("deduction")}><Plus aria-hidden="true" />Add deduction</Button></div> : !items.length && <p className="text-sm text-muted-foreground">None.</p>}
  </>;
}
