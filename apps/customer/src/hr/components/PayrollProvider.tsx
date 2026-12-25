import type { ReactNode } from "react";
import { useAuthContext } from "../../hooks/useAuthContext";
import { useRemoteData } from "../../hooks/useRemoteData";
import { PayrollContext, type PayrollStatus } from "../hooks/usePayroll";

// People without an HR role, and talent (who are never on payroll), make no request at all.
export default function PayrollProvider({ children }: { children: ReactNode }) {
  const { user } = useAuthContext();
  const status = useRemoteData<PayrollStatus>(user?.role && user.role !== "talent" ? "payroll/status" : null);
  return <PayrollContext.Provider value={status}>{children}</PayrollContext.Provider>;
}
