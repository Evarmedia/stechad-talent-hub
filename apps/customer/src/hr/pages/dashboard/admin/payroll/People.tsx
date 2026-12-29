import { useEffect, useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@stechad/ui/avatar";
import { Badge } from "@stechad/ui/badge";
import { Button } from "@stechad/ui/button";
import { Card, CardContent } from "@stechad/ui/card";
import { Input } from "@stechad/ui/input";
import { Label } from "@stechad/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@stechad/ui/table";
import { money } from "@stechad/platform-client/contracts/billing";
import RecordPagination from "../../../../../components/RecordPagination";
import ServerDataState from "../../../../../components/ServerDataState";
import { useRemoteData } from "../../../../../hooks/useRemoteData";
import { usePayroll } from "../../../../hooks/usePayroll";
import { lastDayPassed } from "../../../../lib/payMonths";
import PayEditor from "./PayEditor";
import type { OrganizationPay, PayrollPerson, PaySetup, PeoplePage } from "./types";

const PAGE_SIZE = 25;
const amber = "border-amber-600/40 text-amber-700", green = "border-emerald-600/40 text-emerald-700";
// What stands between this person and being paid, most important first.
const readiness = ({ setup, bank, left }: PayrollPerson): [string, string] =>
  setup && !setup.included ? ["Left out", "text-muted-foreground"]
    : !setup?.gross_minor ? ["Pay missing", amber]
      : left && !setup.pay_until ? ["Last day missing", amber]
      // Back at work, perhaps, but the old last day keeps them out of every new payroll without a word.
      : !left && lastDayPassed(setup.pay_until) ? ["Last day has passed", amber]
      : setup.paid_outside ? ["Paid outside", "text-muted-foreground"]
        : bank.status === "missing" ? ["Bank details missing", amber]
          // Left before this month: last month's payroll may still pay them, but they are not in this one, so not "Ready".
          : lastDayPassed(setup.pay_until) ? ["Last day has passed", "text-muted-foreground"] : ["Ready", green];
const Person = ({ person }: { person: PayrollPerson }) => <div className="flex min-w-0 items-center gap-3">
  <Avatar className="h-9 w-9"><AvatarImage src={person.avatar || undefined} alt="" /><AvatarFallback className="text-xs">{person.name.split(" ").map(part => part[0]).slice(0, 2).join("").toUpperCase()}</AvatarFallback></Avatar>
  <div className="min-w-0"><p className="break-words font-medium">{person.name}{person.left && <Badge variant="outline" className="ml-2">Left</Badge>}</p><p className="break-words text-xs text-muted-foreground">{[person.job_title, person.department].filter(Boolean).join(" · ") || person.email}</p></div>
</div>;
const Bank = ({ bank }: { bank: PayrollPerson["bank"] }) => bank.status === "missing" ? <span className="text-muted-foreground">Not added</span>
  : <>{bank.bank_name} <span className="whitespace-nowrap tabular-nums">•••• {bank.last4}</span>{bank.status === "pending" && <span className="block text-xs text-amber-700">Change waiting for approval</span>}</>;
const State = ({ person }: { person: PayrollPerson }) => { const [label, tone] = readiness(person); return <Badge variant="outline" className={`whitespace-nowrap ${tone}`}>{label}</Badge>; };
const Pay = ({ person }: { person: PayrollPerson }) => person.setup?.gross_minor ? <span className="tabular-nums">{money(person.setup.gross_minor)}</span> : <span className="text-muted-foreground">Not set</span>;

export default function PayrollPeople() {
  const { data: status } = usePayroll();
  const [typed, setTyped] = useState(""), [search, setSearch] = useState(""), [page, setPage] = useState(1);
  const [editing, setEditing] = useState<string | null>(null), [saved, setSaved] = useState<Record<string, PaySetup>>({});
  const list = useRemoteData<PeoplePage>("payroll/people", { search, page, size: PAGE_SIZE });
  const settings = useRemoteData<OrganizationPay>("payroll/settings");
  // One request after typing stops, not one per letter. Without a new search the page stays where it is.
  useEffect(() => { if (typed.trim() === search) return; const timer = setTimeout(() => { setSearch(typed.trim()); setPage(1); }, 300); return () => clearTimeout(timer); }, [typed, search]);
  // The last page can empty while someone is on it, so go to the page that is now last.
  useEffect(() => { if (list.data && !list.data.people.length) setPage(Math.max(1, Math.ceil(list.data.total / PAGE_SIZE))); }, [list.data]);
  if (!list.data) return <ServerDataState embedded title="People and pay" error={list.error} onRetry={list.reload} />;
  const { total, summary } = list.data;
  // A save shows at once, even when the list can't be read again after it.
  const people = list.data.people.map(item => { const setup = saved[item.user_id]; return setup && setup.revision > (item.setup?.revision ?? 0) ? { ...item, setup } : item; });
  const person = people.find(item => item.user_id === editing);
  if (editing && !person) setEditing(null);
  // Rows about to be replaced can't be opened: new rows would close the sheet or overwrite what was typed in it.
  const waiting = list.loading || typed.trim() !== search;
  const action = (item: PayrollPerson) => <Button size="sm" variant="outline" aria-disabled={waiting} onClick={() => { if (!waiting) setEditing(item.user_id); }}>{!status?.can_prepare ? "View pay" : item.setup?.gross_minor ? "Edit pay" : "Set pay"}<span className="sr-only"> for {item.name}</span></Button>;
  const empty = waiting ? "Loading people…" : search ? `Nobody matches “${search}”.` : "Nobody to pay yet. People appear here once they have an HR role that is paid through payroll.";
  return <div className="space-y-6">
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-4 xl:grid-cols-[repeat(4,1fr)_1.6fr]">
      {([["People", summary.people], ["Ready to pay", summary.ready], ["Missing pay", summary.missing_pay, true], ["Missing bank details", summary.missing_bank, true]] as const).map(([label, value, warn]) =>
        <div key={label} className="bg-background p-4"><dt className="text-sm text-muted-foreground">{label}</dt><dd className={`mt-1 text-xl font-semibold tabular-nums ${warn && value > 0 ? "text-amber-700" : ""}`}>{value}</dd></div>)}
      <div className="col-span-2 bg-background p-4 sm:col-span-4 xl:col-span-1"><dt className="text-sm text-muted-foreground">Gross pay a month</dt><dd className="mt-1 text-xl font-semibold tabular-nums">{money(summary.monthly_gross_minor)}</dd></div>
    </dl>
    <Card className="min-w-0"><CardContent className="space-y-4 p-4 md:p-6">
      <div className="max-w-md space-y-2"><Label htmlFor="payroll-search">Search people</Label><Input id="payroll-search" type="search" placeholder="Name, email or employee ID" value={typed} onChange={event => setTyped(event.target.value)} /></div>
      {list.error && <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-destructive"><p>{list.error}</p><Button size="sm" variant="outline" onClick={list.reload}>Try again</Button></div>}
      <div aria-busy={waiting} className={waiting ? "opacity-60" : ""}>
        <span role="status" className="sr-only">{list.loading ? "Loading people…" : ""}</span>
        {!people.length ? !list.error && <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">{empty}</p> : <>
          <ul aria-label="People and pay" className="divide-y rounded-lg border md:hidden">{people.map(item => <li key={item.user_id} className="space-y-3 p-4">
            <Person person={item} />
            <dl className="grid grid-cols-2 gap-3 text-sm"><div><dt className="text-xs text-muted-foreground">Gross a month</dt><dd className="font-medium"><Pay person={item} /></dd></div><div><dt className="text-xs text-muted-foreground">Bank</dt><dd><Bank bank={item.bank} /></dd></div></dl>
            <div className="flex flex-wrap items-center justify-between gap-3">{action(item)}<State person={item} /></div>
          </li>)}</ul>
          <div className="hidden md:block"><Table aria-label="People and pay"><TableHeader><TableRow><TableHead>Person</TableHead><TableHead className="text-right">Gross a month</TableHead><TableHead>Bank</TableHead><TableHead>Status</TableHead><TableHead><span className="sr-only">Actions</span></TableHead></TableRow></TableHeader>
            <TableBody>{people.map(item => <TableRow key={item.user_id}><TableCell><Person person={item} /></TableCell><TableCell className="text-right"><Pay person={item} /></TableCell><TableCell><Bank bank={item.bank} /></TableCell><TableCell><State person={item} /></TableCell><TableCell className="text-right">{action(item)}</TableCell></TableRow>)}</TableBody></Table></div>
        </>}
      </div>
      {total > PAGE_SIZE && <RecordPagination page={page} onChange={setPage} pagination={{ currentPage: page, totalPages: Math.ceil(total / PAGE_SIZE), totalItems: total }} />}
    </CardContent></Card>
    {person && <PayEditor person={person} organization={settings.data} readOnly={!status?.can_prepare} list={list} onClose={() => setEditing(null)}
      onSaved={setup => { setSaved(current => ({ ...current, [person.user_id]: setup })); list.reload(); setEditing(null); }} />}
  </div>;
}
