import { useState } from "react";
import { Button } from "@stechad/ui/button";
import type { PayProblem } from "./types";

type Fix = "pay" | "payslip";
type Person = Pick<PayProblem, "user_id" | "payslip_id" | "name">;
type OnFix = (fix: Fix, person: Person, opener: HTMLElement) => void;
// What each problem means and where it is fixed. A code this list doesn't know shows the server's own words.
const guide: Record<string, { title: string; how: string; fixes: [Fix, string][] }> = {
  missing_pay: { title: "No monthly pay", how: "Set what they are paid, or turn off Include in payroll to leave them out.", fixes: [["pay", "Set pay"]] },
  missing_last_day: { title: "Left, with no last day of pay", how: "Set the last day you pay them for, or turn off Include in payroll to leave them out.", fixes: [["pay", "Set last day"]] },
  missing_bank: { title: "No bank account", how: "Ask them to open their profile page and add one under Bank details. If they have left, or you pay them yourself, mark them as paid outside Stechad on their payslip.", fixes: [["payslip", "Open payslip"]] },
  negative_net: { title: "Deductions are more than pay", how: "Lower a one-off deduction on the payslip, or a monthly one in their pay.", fixes: [["payslip", "Open payslip"], ["pay", "Edit pay"]] },
  over_limit: { title: "Take-home pay over ₦1,000,000", how: "One transfer can't carry more than that. Pay them yourself and mark them as paid outside Stechad on their payslip.", fixes: [["payslip", "Open payslip"]] },
};
const SHOWN = 5;

// The people something is about, with a button for each fix. Five, until all are asked for.
export function PeopleToFix({ label, people, fixes, onFix }: { label: string; people: Person[]; fixes: [Fix, string][]; onFix?: OnFix }) {
  const [all, setAll] = useState(false);
  return <>
    <ul aria-label={label} className="space-y-2">{(all ? people : people.slice(0, SHOWN)).map(person => <li key={person.payslip_id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <span className="min-w-0 break-words text-sm font-medium">{person.name}</span>
      {onFix && <span className="flex flex-wrap gap-2">{fixes.map(([fix, name]) => <Button key={fix} size="sm" variant="outline" onClick={event => onFix(fix, person, event.currentTarget)}>{name}<span className="sr-only"> for {person.name}</span></Button>)}</span>}
    </li>)}</ul>
    {people.length > SHOWN && !all && <Button size="sm" variant="ghost" onClick={() => setAll(true)}>Show all {people.length}<span className="sr-only"> people: {label}</span></Button>}
  </>;
}
function Group({ code, problems, onFix }: { code: string; problems: PayProblem[]; onFix?: OnFix }) {
  const { title, how, fixes } = guide[code] || { title: "Something else to check", how: problems[0].message, fixes: [["payslip", "Open payslip"]] as [Fix, string][] };
  return <li className="space-y-3 p-4 md:px-6">
    <div><h4 className="text-sm font-semibold">{title}{problems.length > 1 && <span className="ml-2 font-normal tabular-nums text-muted-foreground">{problems.length} people</span>}</h4><p className="mt-1 max-w-prose text-sm text-muted-foreground">{how}</p></div>
    <PeopleToFix label={title} people={problems} fixes={fixes} onFix={onFix} />
  </li>;
}

// Everything that stops a draft being submitted, one entry for each kind of problem so a long list stays readable. Without onFix (people who only approve) it is information.
export default function RunProblems({ problems, onFix }: { problems: PayProblem[]; onFix?: OnFix }) {
  const codes = [...new Set(problems.map(problem => problem.code))];
  return <section aria-labelledby="run-problems" className="overflow-hidden rounded-lg border border-amber-600/40">
    <div className="bg-amber-50 px-4 py-3 md:px-6"><h3 id="run-problems" className="font-semibold">{problems.length === 1 ? "1 thing" : `${problems.length} things`} to fix before this can be submitted</h3>{!onFix && <p className="mt-1 text-sm">Someone who prepares payroll has to fix {problems.length === 1 ? "it" : "them"}.</p>}</div>
    <ul className="divide-y">{codes.map(code => <Group key={code} code={code} problems={problems.filter(problem => problem.code === code)} onFix={onFix} />)}</ul>
  </section>;
}
