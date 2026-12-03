import ServerDataState from "../../../../components/ServerDataState";
import { useServerState } from "../../../../hooks/useServerState";
import { Badge } from "@stechad/ui/badge";
import { Button } from "@stechad/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@stechad/ui/card";
import { Input } from "@stechad/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@stechad/ui/table";
import { Textarea } from "@stechad/ui/textarea";
import { useToast } from "@stechad/ui/hooks/use-toast";
import { getErrorMessage } from "@stechad/platform-client/errors";
import apiService from "@stechad/platform-client/apiService";
import { useCallback, useEffect, useState } from "react";

type Invoice = {
  id: string;
  invoiceNumber: string;
  period: string;
  amount: number;
  currency: string;
  status: string;
  feedback?: string | null;
};

type ReferralSummary = {
  referral_code?: string;
  total_rewards?: number;
  pending_rewards?: number;
  completed_referrals?: number;
  referrals_made?: number;
};

const TalentInvoicesPage = () => {
  const { toast } = useToast();
  const [submitting, setSubmitting] = useState(false);
  const { loading: dataLoading, error: dataError, start, resolve, reject } = useServerState();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [referrals, setReferrals] = useState<ReferralSummary>({});
  const [form, setForm] = useState({
    period: "",
    amount: "",
    currency: "USD",
    notes: "",
  });
  const load = useCallback(async () => {
    start();
    try {
      const [invoiceResponse, referralResponse] = await Promise.all([
        apiService.get("staff/invoices"),
        apiService.get("referrals/dashboard"),
      ]);
      setInvoices(invoiceResponse?.data || invoiceResponse || []);
      setReferrals(referralResponse?.data || referralResponse || {});
      resolve();
    } catch (error) {
      reject(error);
      toast({
        title: "Could not load payment data",
        description: getErrorMessage(error),
        variant: "destructive",
      });
    }
  }, [toast, start, resolve, reject]);
  useEffect(() => {
    void load();
  }, [load]);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      await apiService.post("staff/invoices", {
        ...form,
        amount: Number(form.amount),
      });
      toast({ title: "Invoice submitted for review" });
      setForm({ period: "", amount: "", currency: "USD", notes: "" });
      await load();
    } catch (error) {
      toast({
        title: "Could not submit invoice",
        description: getErrorMessage(error),
        variant: "destructive",
      });
    } finally { setSubmitting(false); }
  };
  if (dataLoading || dataError) return <ServerDataState title="Talent invoicing" error={dataError} onRetry={() => void load()} />;

  return (
    <div className='p-4 md:p-8 mx-auto space-y-6'>
      <div>
        <p className='text-sm uppercase tracking-[0.2em] text-primary/80'>
          Payments
        </p>
        <h1 className='text-2xl font-bold text-primary'>Talent invoicing</h1>
      </div>
      <div className='grid grid-cols-1 xl:grid-cols-[1.1fr_0.9fr] gap-6'>
        <Card>
          <CardHeader>
            <CardTitle>Raise invoice</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={submit} className='space-y-3'>
              <Input
                required
                placeholder='Billing period'
                value={form.period}
                onChange={(e) =>
                  setForm((p) => ({ ...p, period: e.target.value }))
                }
              />
              <div className='grid grid-cols-[1fr_100px] gap-2'>
                <Input
                  required
                  type='number'
                  min='0.01'
                  step='0.01'
                  placeholder='Amount'
                  value={form.amount}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, amount: e.target.value }))
                  }
                />
                <select
                  value={form.currency}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, currency: e.target.value }))
                  }
                  className='rounded-md border px-3 py-2 text-sm'
                >
                  <option>USD</option>
                  <option>EUR</option>
                  <option>GBP</option>
                </select>
              </div>
              <Textarea
                className='min-h-[100px]'
                placeholder='Line items and activity summary'
                value={form.notes}
                onChange={(e) =>
                  setForm((p) => ({ ...p, notes: e.target.value }))
                }
              />
              <Button className='w-full' disabled={submitting}>{submitting ? 'Submitting…' : 'Submit for review'}</Button>
            </form>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Referral earnings</CardTitle>
          </CardHeader>
          <CardContent className='space-y-3'>
            <div className='rounded-lg border bg-red-50 p-3'>
              <p className='text-sm text-muted-foreground'>Referral code</p>
              <p className='text-xl font-bold text-primary'>
                {referrals.referral_code || "—"}
              </p>
            </div>
            <div className='grid grid-cols-2 gap-3'>
              <div className='rounded-lg border p-3'>
                <p className='text-sm text-muted-foreground'>Earned</p>
                <p className='font-bold'>
                  ${Number(referrals.total_rewards || 0).toLocaleString()}
                </p>
              </div>
              <div className='rounded-lg border p-3'>
                <p className='text-sm text-muted-foreground'>Pending</p>
                <p className='font-bold'>
                  ${Number(referrals.pending_rewards || 0).toLocaleString()}
                </p>
              </div>
            </div>
            <p className='text-sm text-muted-foreground'>
              {referrals.completed_referrals || 0} of{" "}
              {referrals.referrals_made || 0} referrals completed.
            </p>
          </CardContent>
        </Card>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Invoice activity</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice</TableHead>
                <TableHead>Period</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {invoices.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>
                    <p>{item.invoiceNumber}</p>
                    {item.feedback && (
                      <p className='text-xs text-muted-foreground'>
                        {item.feedback}
                      </p>
                    )}
                  </TableCell>
                  <TableCell>{item.period}</TableCell>
                  <TableCell>
                    {item.currency} {item.amount.toLocaleString()}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        item.status === "Disputed"
                          ? "destructive"
                          : ["Approved", "Accounts Approved", "Paid"].includes(
                                item.status,
                              )
                            ? "white"
                            : "secondary"
                      }
                    >
                      {item.status}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
};

export default TalentInvoicesPage;
