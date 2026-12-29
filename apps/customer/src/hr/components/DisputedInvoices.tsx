import ServerDataState from "../../components/ServerDataState";
import { approvalLabel, useApprovals } from "../hooks/useApprovals";
import ReviewActionDialog from "./ReviewActionDialog";
import { Button } from "@stechad/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@stechad/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@stechad/ui/table";

const PERMISSIONS = ["approve_invoices"];
const day = (value: string) => new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Lagos" });

// Below the approvals queue on both approvals pages. Only people who may approve invoices see it, or ask for it.
export default function DisputedInvoices() {
  const { canReview, items, loading, error, reload, review, dialog } = useApprovals("staff/approvals/disputed", PERMISSIONS);
  if (!canReview) return null;
  if (error || !items) return <ServerDataState embedded title="Disputed invoices" error={error} onRetry={reload} />;
  return <Card>
    <CardHeader><CardTitle>Disputed invoices</CardTitle><p className="text-sm text-muted-foreground">Approve one here once the dispute is settled.</p></CardHeader>
    <CardContent>
      {!items.length ? <p className="py-8 text-center text-muted-foreground">There are no disputed invoices.</p> : <Table>
        <TableHeader><TableRow><TableHead>Invoice</TableHead><TableHead>Owner</TableHead><TableHead>Disputed</TableHead><TableHead>Reason</TableHead><TableHead>Actions</TableHead></TableRow></TableHeader>
        <TableBody>{items.map((item) => <TableRow key={item.id}>
          <TableCell>{item.item}{item.description && <p className="text-sm text-muted-foreground">{item.description}</p>}</TableCell>
          <TableCell>{item.owner}</TableCell>
          <TableCell><span className="whitespace-nowrap">{item.reviewed_at ? day(item.reviewed_at) : "—"}</span>{item.reviewed_by && <p className="text-sm text-muted-foreground">by {item.reviewed_by}</p>}</TableCell>
          <TableCell>{item.feedback || "No reason given"}</TableCell>
          <TableCell>{item.actions.map((action) => <Button key={action} size="sm" disabled={loading} aria-label={`${approvalLabel(action)}: ${item.owner}, ${item.item}`} onClick={() => review(item, action)}>{approvalLabel(action)}</Button>)}</TableCell>
        </TableRow>)}</TableBody>
      </Table>}
    </CardContent>
    <ReviewActionDialog {...dialog} />
  </Card>;
}
