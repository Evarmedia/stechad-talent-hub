import ServerDataState from "../../components/ServerDataState";
import { approvalLabel, useApprovals } from "../hooks/useApprovals";
import ReviewActionDialog from "./ReviewActionDialog";
import { Badge } from "@stechad/ui/badge";
import { Button } from "@stechad/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@stechad/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@stechad/ui/table";

export default function ApprovalQueue() {
  const { canReview, items, loading, error, reload, review, dialog } = useApprovals();
  if (!canReview) return null;
  if (loading || error || !items) return <ServerDataState title="Approvals" error={error} onRetry={reload} />;

  return (
    <div className='space-y-6'>
      <Card>
        <CardHeader>
          <CardTitle>Assigned approval queue</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Request</TableHead>
                <TableHead>Owner</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Receipt</TableHead>
                <TableHead>Info</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item) => (
                <TableRow key={`${item.type}-${item.id}`}>
                  <TableCell>{item.item}</TableCell>
                  <TableCell>{item.owner}</TableCell>
                  <TableCell className='capitalize'>{item.type}</TableCell>
                  <TableCell>
                    <Badge variant='secondary'>{item.status}</Badge>
                  </TableCell>
                  <TableCell>
                    {item.receipt_url ? (
                      <a
                        href={item.receipt_url}
                        target='_blank'
                        rel='noreferrer'
                        className='text-sm text-primary underline'
                      >
                        View receipt
                      </a>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell>
                    {item.description ? (
                      <p className='text-sm text-muted-foreground'>{item.description}</p>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell className='space-x-2'>
                    {item.actions.map((action) => (
                      <Button
                        key={action}
                        size='sm'
                        variant={
                          action === "rejected" || action === "disputed"
                            ? "destructive"
                            : "default"
                        }
                        onClick={() => review(item, action)}
                      >
                        {approvalLabel(action, item)}
                      </Button>
                    ))}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {!items.length && (
            <p className='py-10 text-center text-muted-foreground'>
              No requests currently need your approval.
            </p>
          )}
        </CardContent>
      </Card>
      <ReviewActionDialog {...dialog} />
    </div>
  );
}
