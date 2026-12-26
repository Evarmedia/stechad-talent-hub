import Ledger from "./Ledger";
import type { PayrollRun } from "./types";

// From gross pay to take-home pay for the whole payroll, on the page and again before submitting.
export default function TakeHomeLedger({ totals }: { totals: PayrollRun["totals"] }) {
  // Loans and other deductions have no total of their own; they are what is left between gross and take-home.
  const other = totals.gross_minor - totals.paye_minor - totals.pension_employee_minor - totals.nhf_minor - totals.net_minor;
  return <>
    <Ledger label="From gross pay to take-home pay" rows={[
      { label: "Gross pay", amount: totals.gross_minor },
      { label: "PAYE tax", amount: 0 - totals.paye_minor },
      { label: "Pension from pay", amount: 0 - totals.pension_employee_minor },
      { label: "National Housing Fund (NHF)", amount: 0 - totals.nhf_minor },
      ...(other ? [{ label: "Loans and other deductions", amount: 0 - other }] : []),
      { label: "Take-home pay", amount: totals.net_minor, total: true },
    ]} />
    <div className="mt-4 rounded-md bg-muted px-3 py-1.5"><Ledger label="Cost to the organization on top" rows={[{ label: "Employer pension", note: "On top of gross pay", amount: totals.pension_employer_minor }]} /></div>
  </>;
}
