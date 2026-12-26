import type { ReactNode } from "react";
import { Button } from "@stechad/ui/button";
import { money } from "@stechad/platform-client/contracts/billing";
import { documentFacts, documentNames, longDate, type StoredNumber } from "@stechad/platform-client/contracts/payroll";
import { documentKinds, steps, type StepKey, type WalletApplication } from "./walletApplication";

const Missing = () => <span className="text-amber-700">Missing</span>;
const ending = ({ last4 }: StoredNumber) => last4 ? `Ends in ${last4}` : null;
// Everything in the application, read-only, in the order of its steps. With onEdit each part has a way back to its step.
export default function WalletSummary({ application, onEdit }: { application: WalletApplication; onEdit?: (step: StepKey) => void }) {
  const { company, director, documents, withdrawal_account: account } = application;
  const parts: [StepKey, [string, ReactNode][]][] = [
    ["company", [["Legal name", company.legal_name], ["RC number", company.rc_number], ["Tax ID (TIN)", company.tin], ["Address", company.address && <span className="whitespace-pre-line">{company.address}</span>], ["Expected pay a month", company.expected_payroll_minor && money(company.expected_payroll_minor)]]],
    ["director", [["Name", director.first_name && director.last_name && `${director.first_name} ${director.last_name}`], ["Phone", director.phone], ["Email", director.email], ["Date of birth", director.date_of_birth && longDate(director.date_of_birth)], ["BVN", ending(director.bvn)], ["NIN", ending(director.nin)], ["Agrees to this", director.consent && "Yes"]]],
    ["documents", documentKinds.map(kind => { const document = documents.find(item => item.kind === kind); return [documentNames[kind], document && documentFacts(document)]; })],
    ["account", [["Bank", account?.bank_name], ["Account number", account && <span className="font-mono">{account.account_number}</span>], ["Account name", account?.account_name]]],
  ];
  return <div className="divide-y rounded-lg border">{parts.map(([key, rows]) => { const name = steps.find(([step]) => step === key)![1]; return <section key={key} aria-label={name} className="p-4">
    <div className="flex items-center justify-between gap-3"><h4 className="text-sm font-semibold">{name}</h4>{onEdit && <Button type="button" size="sm" variant="outline" onClick={() => onEdit(key)}>Edit<span className="sr-only"> {name.toLowerCase()}</span></Button>}</div>
    <dl className="mt-3 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">{rows.map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="break-words tabular-nums">{value || <Missing />}</dd></div>)}</dl>
  </section>; })}</div>;
}
