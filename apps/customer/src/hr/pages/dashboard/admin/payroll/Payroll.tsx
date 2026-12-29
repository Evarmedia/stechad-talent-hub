import type { ReactNode } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import ServerDataState from "../../../../../components/ServerDataState";
import { canOpenPayroll, canOpenWallet, hasWallet, usePayroll } from "../../../../hooks/usePayroll";

const tabs = [["runs", "Payrolls"], ["people", "People and pay"], ["bank-changes", "Bank changes"], ["wallet", "Wallet"], ["settings", "Settings"]] as const;
const notice = (title: string, body: ReactNode) => <div className="p-4 md:p-8"><h1 className="text-2xl font-bold text-primary">Payroll</h1><section className="mt-6 max-w-2xl rounded-lg border p-6" aria-labelledby="payroll-closed"><h2 id="payroll-closed" className="text-lg font-semibold">{title}</h2><div className="mt-2 text-sm text-muted-foreground">{body}</div></section></div>;

// The payroll pages share this heading and tab bar. The server's status decides who gets in; every request is checked again there.
export default function Payroll() {
  const { data: status, error, reload } = usePayroll(), { pathname } = useLocation();
  if (!status) return <ServerDataState title="Payroll" error={error} onRetry={reload} />;
  const open = canOpenPayroll(status), wallet = canOpenWallet(status);
  // The wallet can stay open while the other pages are closed (see canOpenWallet). Their notice then points to it.
  if (!open && !(wallet && /\/wallet\/?$/.test(pathname))) {
    const walletLink = wallet && <p className="mt-3"><Link className="text-primary underline" to="/admin/payroll/wallet">{hasWallet(status) ? "Open your wallet" : "Fill in the wallet application"}</Link>{hasWallet(status) ? ", which stays available." : " now, and submit it once you have a paid plan."}</p>;
    if (!status.enabled) return notice("Payroll is off", <>STECHAD has turned payroll off for everyone. Your pay details are kept and come back when it is on again.{walletLink}</>);
    if (!status.included) return notice("Your plan does not include payroll", <>Payroll comes with every paid HR plan. An organization owner or administrator can change the plan in <Link className="text-primary underline" to="/organization/billing">Billing</Link>.{walletLink}</>);
    return notice("Access denied", "Your role does not include payroll. Someone who manages HR roles can add it to your role.");
  }
  return <div className="min-w-0 space-y-6 p-4 md:p-8">
    <div><h1 tabIndex={-1} className="text-2xl font-bold text-primary">Payroll</h1>{open && <p className="mt-1 text-sm text-muted-foreground">Prepare each month's pay, set what people are paid and check changes to their bank details.</p>}</div>
    {open && <nav aria-label="Payroll" className="inline-flex max-w-full flex-wrap rounded-md bg-muted p-1 text-muted-foreground">
      {tabs.map(([path, label]) => <NavLink key={path} to={path} className={({ isActive }) => `inline-flex min-h-9 items-center rounded-sm px-3 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${isActive ? "bg-background text-foreground shadow-sm" : "hover:text-foreground"}`}>{label}</NavLink>)}
    </nav>}
    <Outlet />
  </div>;
}
