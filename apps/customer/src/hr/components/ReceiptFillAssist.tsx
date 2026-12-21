import { Button } from "@stechad/ui/button";
import api from "@stechad/platform-client/apiService";
import AiPreviewDialog from "./AiPreviewDialog";
import { useAiAvailable } from "../hooks/useAiAvailable";
import { useAiRequest } from "../hooks/useAiRequest";
import { day, money, receiptPatch, type ReceiptFields, type ReceiptReading } from "./receiptFill";

// "Fill from receipt" on the expense form: AI reads the chosen receipt, the preview shows what it found
// and any likely duplicate claims, and nothing changes until "Use these". Submitting stays separate.
export default function ReceiptFillAssist({ receipt, categories, currencies, onUse }: { receipt: File | null; categories: string[]; currencies: string[]; onUse: (patch: Partial<ReceiptFields>) => void }) {
  const { available, organizationId } = useAiAvailable();
  const { open, busy, result, error, run, close } = useAiRequest<ReceiptReading>(organizationId);
  if (!available) return null;
  const read = () => {
    if (!receipt) return;
    void run(async () => {
      const payload = new FormData();
      payload.append("receipt", receipt); payload.append("options", JSON.stringify({ categories }));
      return (await api.post("staff/expenses/ai/receipt", payload, true)).data as ReceiptReading;
    });
  };
  const patch = result ? receiptPatch(result, currencies) : {};
  const rows: Array<[string, string | null]> = result ? [
    ["Amount", result.amount !== null && result.currency ? money(result.amount, result.currency) : result.amount !== null ? String(result.amount) : null],
    ["Date", result.expense_date && day(result.expense_date)], ["Category", result.category], ["Description", result.description],
  ] : [];
  return <div className="space-y-1">
    <Button type="button" variant="outline" size="sm" disabled={!receipt || busy} onClick={read}>Fill from receipt</Button>
    <p className="text-xs text-muted-foreground">{receipt ? "AI reads the receipt and suggests the details; you check them first." : "Choose a receipt first."}</p>
    <AiPreviewDialog open={open} title="Found on the receipt" busy={busy} busyLabel="Reading the receipt…" error={error} canUse={Object.keys(patch).length > 0} onClose={close} onRetry={read}
      onUse={() => { onUse(patch); close(); }}>
      {result && <div className="space-y-3 text-sm">
        {result.duplicates.length > 0 && <div role="note" className="rounded-md border border-amber-300 bg-amber-50 p-3 text-amber-900">
          <p className="font-semibold">This may be a duplicate</p>
          <ul className="mt-1 list-disc pl-5">{result.duplicates.map(claim => <li key={claim.expense_claim_id}>You already claimed {money(claim.amount, claim.currency)} on {day(claim.expense_date)} ({claim.category}, {claim.status.replace(/_/g, " ")}).</li>)}</ul>
          <p className="mt-1">You can still submit it if it's a different expense.</p>
        </div>}
        {rows.some(([, value]) => value)
          ? <dl className="space-y-2">{rows.filter(([, value]) => value).map(([label, value]) => <div key={label}><dt className="font-semibold">{label}</dt><dd>{value}</dd></div>)}</dl>
          : <p>Nothing could be read from this receipt. Fill in the details yourself.</p>}
        {result.currency && !currencies.includes(result.currency) && <p>The receipt is in {result.currency}, which this form doesn't offer, so the amount isn't filled in. Enter it yourself.</p>}
        {result.amount !== null && !result.currency && <p>No currency was found, so the amount isn't filled in. Enter it yourself.</p>}
      </div>}
    </AiPreviewDialog>
  </div>;
}
