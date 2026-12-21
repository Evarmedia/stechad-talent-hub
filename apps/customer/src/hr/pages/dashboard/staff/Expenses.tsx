import ServerDataState from "../../../../components/ServerDataState";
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
import { useAuthContext } from "../../../../hooks/useAuthContext";
import { useServerState } from "../../../../hooks/useServerState";
import { can } from "../../../lib/permissions";
import apiService from "@stechad/platform-client/apiService";
import { Loader2, ReceiptText, Wallet } from "lucide-react";
import CurrencyTotals from "../../../components/CurrencyTotals";
import ReceiptFillAssist from "../../../components/ReceiptFillAssist";
import { totalsByCurrency } from "../../../lib/expenseTotals";
import { useCallback, useEffect, useRef, useState } from "react";

const CATEGORIES = ["Travel", "Equipment", "Internet", "Meals", "Other"];
const CURRENCIES = ["USD", "EUR", "GBP", "NGN"];

type ExpenseClaim = {
  id: string;
  category: string;
  amount: number | string;
  currency: string;
  status: string;
  feedback?: string | null;
  receiptUrl?: string | null;
  receiptName?: string | null;
};

const getErrorMessage = (error: unknown) => {
  if (error instanceof Error) return error.message;
  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof error.message === "string"
  )
    return error.message;
  return "An unexpected error occurred.";
};

const StaffExpensesPage = () => {
  const { user } = useAuthContext();
  const { toast } = useToast();
  const { loading: dataLoading, error: dataError, start, resolve, reject } = useServerState();
  const receiptInput = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState({
    category: "Travel",
    amount: "",
    currency: "USD",
    description: "",
    expense_date: new Date().toISOString().slice(0, 10),
  });
  const [receipt, setReceipt] = useState<File | null>(null);
  const [claims, setClaims] = useState<ExpenseClaim[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadExpenses = useCallback(async () => {
    start();
    try {
      const response = await apiService.get("staff/expenses");
      setClaims(response?.data || response || []);
      resolve();
    } catch (error) {
      reject(error);
      toast({
        title: "Could not load expenses",
        description: getErrorMessage(error),
        variant: "destructive",
      });
    }
  }, [toast, start, resolve, reject]);
  useEffect(() => {
    void loadExpenses();
  }, [loadExpenses]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (isSubmitting) return;
    if (!receipt)
      return toast({
        title: "Receipt required",
        description: "Attach an image or PDF receipt.",
        variant: "destructive",
      });
    const payload = new FormData();
    Object.entries(form).forEach(([key, value]) => payload.append(key, value));
    payload.append("receipt", receipt);
    setIsSubmitting(true);
    try {
      await apiService.post("staff/expenses", payload, true);
      toast({
        title: "Expense submitted",
        description: "Expense claim submitted successfully.",
      });
      setForm({
        category: "Travel",
        amount: "",
        currency: "USD",
        description: "",
        expense_date: new Date().toISOString().slice(0, 10),
      });
      setReceipt(null);
      if (receiptInput.current) receiptInput.current.value = "";
      await loadExpenses();
    } catch (error) {
      toast({
        title: "Could not submit expense",
        description: getErrorMessage(error),
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const totals = totalsByCurrency(claims);

  if (dataLoading || dataError) return <ServerDataState title="Expenses" error={dataError} onRetry={() => void loadExpenses()} />;

  return (
    <div className='p-4 md:p-8 mx-auto space-y-6'>
      <div>
        <p className='text-xs uppercase tracking-[0.2em] text-primary/80'>
          STECHAD People
        </p>
        <h1 className='text-2xl font-bold text-primary'>Expenses</h1>
      </div>
      <div className='grid grid-cols-1 md:grid-cols-3 gap-4'>
        <Card>
          <CardContent className='p-5 flex justify-between'>
            <div>
              <p className='text-xs uppercase text-muted-foreground'>
                Claim total
              </p>
              <p className='text-2xl font-bold text-primary mt-2'>
                <CurrencyTotals totals={totals} empty="No claims yet" />
              </p>
            </div>
            <Wallet className='w-5 h-5 text-primary' />
          </CardContent>
        </Card>
        <Card>
          <CardContent className='p-5 flex justify-between'>
            <div>
              <p className='text-xs uppercase text-muted-foreground'>
                Approved
              </p>
              <p className='text-2xl font-bold text-primary mt-2'>
                <CurrencyTotals totals={totals} field="approved" empty={claims.length ? "Nothing approved yet" : "No claims yet"} />
              </p>
            </div>
            <ReceiptText className='w-5 h-5 text-emerald-700' />
          </CardContent>
        </Card>
        <Card>
          <CardContent className='p-5 flex justify-between'>
            <div>
              <p className='text-xs uppercase text-muted-foreground'>Pending</p>
              <p className='text-2xl font-bold text-primary mt-2'>
                {claims.filter((item) => item.status === "Pending").length}
              </p>
            </div>
            <ReceiptText className='w-5 h-5 text-amber-700' />
          </CardContent>
        </Card>
      </div>
      <div className='grid grid-cols-1 xl:grid-cols-2 gap-6'>
        {can(user, "submit_expenses") && <Card>
          <CardHeader>
            <CardTitle>Submit expense claim</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className='space-y-4'>
              <select
                value={form.category}
                onChange={(e) =>
                  setForm((p) => ({ ...p, category: e.target.value }))
                }
                className='w-full rounded-md border px-3 py-2 text-sm'
              >
                {CATEGORIES.map((category) => <option key={category}>{category}</option>)}
              </select>
              <div className='grid grid-cols-[1fr_110px] gap-3'>
                <Input
                  required
                  min='0.01'
                  step='0.01'
                  type='number'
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
                  {CURRENCIES.map((currency) => <option key={currency}>{currency}</option>)}
                </select>
              </div>
              <Input
                required
                type='date'
                value={form.expense_date}
                onChange={(e) =>
                  setForm((p) => ({ ...p, expense_date: e.target.value }))
                }
              />
              <Textarea
                placeholder='Describe the business expense'
                value={form.description}
                onChange={(e) =>
                  setForm((p) => ({ ...p, description: e.target.value }))
                }
              />
              <div>
                <label className='mb-2 block text-sm font-medium'>
                  Receipt (image or PDF, max 2 MB)
                </label>
                <Input
                  ref={receiptInput}
                  required
                  type='file'
                  accept='image/*,application/pdf'
                  onChange={(e) => setReceipt(e.target.files?.[0] || null)}
                />
              </div>
              <ReceiptFillAssist
                receipt={receipt}
                categories={CATEGORIES}
                currencies={CURRENCIES}
                onUse={(patch) => setForm((p) => ({ ...p, ...patch }))}
              />
              <Button type='submit' disabled={isSubmitting}>
                {isSubmitting && (
                  <Loader2 className='mr-2 h-4 w-4 animate-spin' />
                )}
                {isSubmitting ? "Submitting claim..." : "Submit claim"}
              </Button>
            </form>
          </CardContent>
        </Card>}
        <Card>
          <CardHeader>
            <CardTitle>Claim history</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Category</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Receipt</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {claims.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>
                      <p>{item.category}</p>
                      {item.feedback && (
                        <p className='text-xs text-muted-foreground'>
                          {item.feedback}
                        </p>
                      )}
                    </TableCell>
                    <TableCell>
                      {item.currency} {Number(item.amount).toLocaleString()}
                    </TableCell>
                    <TableCell>
                      {item.receiptUrl ? (
                        <a
                          href={item.receiptUrl}
                          target='_blank'
                          rel='noreferrer'
                          className='text-primary underline'
                        >
                          View
                        </a>
                      ) : (
                        item.receiptName || "—"
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          item.status === "Rejected"
                            ? "secondary"
                            : ["Approved", "Receipt Verified", "Paid"].includes(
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
    </div>
  );
};

export default StaffExpensesPage;
