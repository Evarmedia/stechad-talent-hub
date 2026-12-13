import { Link, useLocation } from "react-router-dom";
import { useOptionalConsole } from "../../workspace/console";

// Switches between the page editor, its sign-ups and sharing; the sign-ups tab shows how many are waiting.
export default function TalentPageNav() {
  const { pathname } = useLocation();
  const pending = useOptionalConsole()?.pendingSignups || 0;
  const tab = (to: string, label: string, count = 0) => {
    const here = pathname.replace(/\/$/, "") === to;
    return <Link to={to} aria-current={here ? "page" : undefined} className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm ${here ? "bg-primary/10 font-semibold text-primary" : "text-text-muted hover:bg-muted hover:text-text-main"}`}>
      {label}{count > 0 && <span className="rounded-full bg-primary px-1.5 text-[11px] font-semibold text-white" aria-label={`, ${count} waiting for approval`}>{count}</span>}
    </Link>;
  };
  return <nav aria-label="Talent page sections" className="flex gap-1">{tab("/organization/talent-page", "Page")}{tab("/organization/talent-page/sign-ups", "Sign-ups", pending)}{tab("/organization/talent-page/share", "Share")}</nav>;
}
