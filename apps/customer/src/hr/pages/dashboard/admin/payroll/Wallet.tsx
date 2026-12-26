import { hasWallet, usePayroll } from "../../../../hooks/usePayroll";
import WalletApplicationPage, { WhatAWalletIs } from "./WalletApplicationPage";
import WalletDetails from "./WalletDetails";

// The Wallet tab: the wallet once it is open, and until then the application for one.
export default function PayrollWallet() {
  const { data: status } = usePayroll();
  if (hasWallet(status)) return <WalletDetails />;
  if (status?.can_prepare) return <WalletApplicationPage />;
  return <section aria-labelledby="wallet-title" className="max-w-2xl space-y-3 rounded-lg border p-4 text-sm md:p-6">
    <h2 id="wallet-title" className="text-lg font-semibold">No wallet yet</h2><WhatAWalletIs />
    <p className="text-muted-foreground">Someone who prepares payroll fills in the application, and an organization owner or admin submits it. You will see the wallet here once it is open.</p>
  </section>;
}
