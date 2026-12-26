import { money } from "@stechad/platform-client/contracts/billing";
import { monthName } from "../../../../lib/payMonths";
import Ledger from "./Ledger";
import type { Payslip } from "./types";

// How the server got to this month's PAYE, step by step. Every figure is the server's, or a sum of two of them.
export default function TaxWorking({ payslip }: { payslip: Payslip }) {
  const { tax, earnings, pension_employee_minor: pension, nhf_minor: nhf, paye_minor: paye } = payslip;
  if (tax.minimum_wage_exempt) return <p className="text-sm">No PAYE this month. Taxable pay of {money(tax.taxable_minor)} is not above the national minimum wage.</p>;
  const oneOff = earnings.reduce((sum, line) => line.key === "one_off" && line.taxable ? sum + line.amount_minor : sum, 0);
  const regular = tax.taxable_minor - oneOff, taxed = regular - pension - nhf;
  const step = "space-y-1", title = "text-sm font-medium";
  return <><ol className="space-y-5">
    <li className={step}><h4 className={title}>1. Take off what is not taxed</h4><Ledger label="Taxed in a normal month" rows={[
      { label: "Taxable pay this month", note: oneOff ? "Without one-off pay" : undefined, amount: regular },
      ...(pension ? [{ label: "Pension", amount: 0 - pension }] : []), ...(nhf ? [{ label: "National Housing Fund (NHF)", amount: 0 - nhf }] : []),
      { label: "Taxed in a normal month", amount: taxed, total: true },
    ]} /></li>
    <li className={step}><h4 className={title}>2. Work out a whole year like this month</h4><Ledger label="Taxed for the year" rows={[
      { label: `12 months of ${money(taxed)}`, amount: 12 * taxed },
      ...(tax.rent_relief_minor ? [{ label: "Rent relief", note: "20% of yearly rent, up to a limit", amount: 0 - tax.rent_relief_minor }] : []),
      { label: "Taxed for the year", note: 12 * taxed < tax.rent_relief_minor ? "Never goes below zero" : undefined, amount: tax.annual_chargeable_minor, total: true },
    ]} /></li>
    <li className={step}><h4 className={title}>3. Tax each part of it at its own rate</h4>{tax.bands.length ? <Ledger label="Tax for the year" rows={[
      ...tax.bands.map((band, index) => ({ label: `${index ? "Next" : "First"} ${money(band.amount_minor)} at ${band.rate}%`, amount: band.tax_minor })),
      { label: "Tax for the year", amount: tax.annual_tax_minor, total: true },
    ]} /> : <p className="text-sm text-muted-foreground">Nothing is left to tax.</p>}</li>
    <li className={step}><h4 className={title}>4. Charge this month's share</h4><Ledger label="PAYE this month" rows={[
      { label: "A twelfth of the year's tax", amount: tax.monthly_tax_minor },
      ...(oneOff ? [{ label: `Extra tax on ${money(oneOff)} of one-off pay`, note: "All charged this month", amount: tax.one_off_tax_minor }] : []),
      { label: "PAYE this month", amount: paye, total: true },
    ]} /></li>
  </ol><p className="text-xs text-muted-foreground">PAYE rates used since {monthName(tax.effective_from)}.</p></>;
}
