import { createContext, useContext } from "react";
import type { useRemoteData } from "../../hooks/useRemoteData";

export type PayrollStatus = {
  // enabled: STECHAD's master switch. included: the organization's plan has payroll.
  enabled: boolean; included: boolean; can_prepare: boolean; can_approve: boolean; is_payee: boolean; wallet: null | { status: string };
};
type State = ReturnType<typeof useRemoteData<PayrollStatus>>;
// One status request for the menu, the payroll pages and the bank details card. PayrollProvider fills it in;
// without one (isolated tests) payroll simply stays hidden.
export const PayrollContext = createContext<State>({ data: null, loading: false, error: "", reload: () => {} });
export const usePayroll = () => useContext(PayrollContext);
export const canOpenPayroll = (status: PayrollStatus | null) => Boolean(status?.enabled && status.included && (status.can_prepare || status.can_approve));
// Someone else saved first: the revision sent is no longer the current one.
export const isStale = (cause: unknown) => (cause as { code?: string } | null)?.code === "PAYROLL_CHANGED";
