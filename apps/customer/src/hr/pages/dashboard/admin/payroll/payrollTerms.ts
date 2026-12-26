// Payroll terms, accepted by an owner or admin when they apply for a wallet. A plain-language draft:
// a lawyer must review it before Payroll is switched on (backend docs/payroll.md, "Before launch").
// PAYROLL_TERMS_VERSION must match the backend's services/payroll/terms.js; the server refuses any other.
export const PAYROLL_TERMS_VERSION = 1;
export const payrollTerms: { title: string; text: string[] }[] = [
  { title: 'What Payroll does', text: [
    'Payroll works out your team’s pay and sends it from your organization’s wallet to their bank accounts.',
    'The wallet and the transfers are provided by FairsurePay and its banking partner, not by STECHAD. STECHAD is not a bank.',
  ] },
  { title: 'Your wallet', text: [
    'The wallet is opened with the details of the director you name. You confirm that they have agreed to this and that everything you give us is true.',
    'We may refuse an application, and we may freeze a wallet if something looks wrong or the law or FairsurePay requires it. We tell the owners that the wallet is frozen, but we may not be able to say why.',
    'Money in the wallet is yours. You can use it to pay your team or send it back to the company bank account you gave us.',
  ] },
  { title: 'Fees', text: [
    'FairsurePay takes a charge when you add money and a fee for each transfer. You see the transfer fees before you approve a payroll.',
    'STECHAD’s own payroll fee is set by your plan and is added to your STECHAD invoice.',
  ] },
  { title: 'Checking before you pay', text: [
    'You are responsible for the salaries, bank details and people in each payroll. Once a transfer succeeds, neither STECHAD nor FairsurePay can promise to get the money back.',
    'If a transfer fails, the money returns to your wallet and you can pay that person again.',
  ] },
  { title: 'Tax and pension', text: [
    'We calculate PAYE, pension and housing fund amounts from the details you enter and the rules we hold. They are a help, not tax advice.',
    'You must file and pay them to the authorities yourself, on time. Payroll does not send them for you.',
  ] },
  { title: 'Personal details', text: [
    'To open the wallet we send FairsurePay your company’s details and the director’s name, contact details, date of birth, BVN and NIN. We keep the BVN and NIN encrypted until the wallet is open, then erase them except the last four digits.',
    'To pay people we send FairsurePay their bank account and the amount. You must tell your team that their pay and bank details are handled this way.',
    'If you delete your organization, we keep the records of payments made for as long as the law requires.',
  ] },
];
