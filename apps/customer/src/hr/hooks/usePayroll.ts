import { createContext, useContext } from "react";
import { useRemoteData } from "../../hooks/useRemoteData";

export type PayrollStatus = {
  // enabled: STECHAD's master switch. included: the organization's plan has payroll.
  enabled: boolean; included: boolean; can_prepare: boolean; can_approve: boolean; is_payee: boolean; wallet: null | { status: string };
};
type State = Omit<ReturnType<typeof useRemoteData<PayrollStatus>>, "refresh" | "code">;
// One status request for the menu, the payroll pages and the bank details card. PayrollProvider fills it in;
// without one (isolated tests) payroll simply stays hidden.
export const PayrollContext = createContext<State>({ data: null, loading: false, error: "", reload: () => {} });
export const usePayroll = () => useContext(PayrollContext);
export const canOpenPayroll = (status: PayrollStatus | null) => Boolean(status?.enabled && status.included && (status.can_prepare || status.can_approve));
// Everyone payroll pays has their own Payslips page. With payroll off or out of the plan it stays only for people who have some.
export const useHasPayslips = () => {
  const { data: status } = usePayroll(), open = Boolean(status?.enabled && status.included);
  const kept = useRemoteData<unknown[]>(status?.is_payee && !open ? "payroll/me/payslips" : null);
  return Boolean(status?.is_payee && (open || kept.data?.length));
};
// Someone else saved first: the revision sent is no longer the current one.
export const isStale = (cause: unknown) => (cause as { code?: string } | null)?.code === "PAYROLL_CHANGED";
// The wallet outlives the other payroll pages: an open one stays visible with payroll off or out of the plan, and the
// application can be filled in before the organization pays for a plan. "creating" means STECHAD is still opening it.
export const hasWallet = (status: PayrollStatus | null) => Boolean(status?.wallet && status.wallet.status !== "creating");
export const canOpenWallet = (status: PayrollStatus | null) => Boolean(status && (status.can_prepare || status.can_approve) && (hasWallet(status) || (status.enabled && (status.included || status.can_prepare))));
