import { useEffect, useRef, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Briefcase, CalendarDays, Check, Clock, Receipt, TrendingUp, Users } from "lucide-react";
import STECHADLogo from "@stechad/ui/STECHADLogo";
import { useAuthContext } from "../hooks/useAuthContext";
import { siteHome } from "../lib/hosts";

const link = "rounded-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2";
const modules = [
  [Users, "People", "Profiles, departments and roles"], [Clock, "Attendance", "Clock in and out from any device"],
  [CalendarDays, "Leave", "Requests and the holiday calendar"], [Receipt, "Expenses", "Claims with the receipt attached"],
  [TrendingUp, "Appraisals", "Goals and review history"], [Briefcase, "Recruitment", "Job posts, applicants and interviews"],
] as const;
const steps = [
  ["Create your account", "Your name, company and work email."],
  ["Confirm your email", "We send a 6-digit code."],
  ["Start using HR", "Your organization is ready, with you as its administrator."],
];

const Modules = () => <ul className="grid max-w-[36rem] grid-cols-2 gap-x-10">{modules.map(([Icon, name, body]) => <li key={name} className="flex gap-4 border-t border-white/25 py-6">
  <Icon className="mt-0.5 h-6 w-6 shrink-0" strokeWidth={1.75} aria-hidden /><div><p className="text-lg font-semibold leading-6">{name}</p><p className="mt-1 text-sm leading-snug text-white/80">{body}</p></div></li>)}</ul>;

const Steps = ({ current }: { current: number }) => <ol className="max-w-md">{steps.map(([title, body], index) => {
  const done = index + 1 < current, now = index + 1 === current;
  return <li key={title} aria-current={now ? "step" : undefined} className="relative flex gap-5 pb-9 last:pb-0">
    {index < steps.length - 1 && <span aria-hidden className="absolute bottom-0 left-[17px] top-9 w-px bg-white/30" />}
    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${now ? "bg-white text-primary" : "border border-white/50"}`}>{done ? <Check className="h-4 w-4" aria-label="Done" /> : index + 1}</span>
    <div className="pt-1"><p className="text-lg font-semibold leading-7">{title}</p><p className="mt-0.5 text-sm text-white/80">{body}</p></div></li>;
})}</ol>;

// Sign-in and business sign-up: the form on the left; on wide screens a burgundy half beside it, with the
// setup steps while someone is signing up (`step`), otherwise what HR covers.
export default function SplitScreen({ title, lead, step, focusTitle = false, children }: { title: string; lead?: string; step?: 1 | 2 | 3; focusTitle?: boolean; children: ReactNode }) {
  const { user, logout } = useAuthContext();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (focusTitle) heading.current?.focus(); }, [title, focusTitle]);
  return <div className="grid min-h-screen grid-cols-[minmax(0,1fr)] bg-white lg:grid-cols-2">
    <div className="flex min-w-0 flex-col px-5 pb-8 pt-4 sm:px-10 lg:px-14">
      <header className="flex items-center justify-between gap-4">
        <a href={siteHome()} aria-label="STECHAD home" className="flex min-h-11 shrink-0 items-center gap-2.5 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
          <STECHADLogo size={34} /><span className={`font-montserrat text-lg font-bold tracking-wide text-primary sm:text-xl ${user ? "hidden sm:inline" : ""}`}>STECHAD</span></a>
        <nav aria-label="Account" className="flex items-center gap-4 whitespace-nowrap text-sm text-text-muted">
          {user ? <><Link to="/workspace" className={`${link} flex min-h-11 items-center`}>Go to workspace</Link><button type="button" onClick={() => void logout()} className="min-h-11 border-0 bg-transparent p-0 font-medium text-text-main shadow-none hover:underline">Sign out</button></>
            : <><span className="-mr-3 hidden sm:inline">{step ? "Have an account?" : "New here?"}</span>{step ? <Link to="/login?product=hr" className={`${link} flex min-h-11 items-center`}>Sign in</Link> : <Link to="/get-started?product=hr" className={`${link} flex min-h-11 items-center`}>Create an account</Link>}</>}
        </nav>
      </header>
      <main className="mx-auto flex w-full max-w-[25rem] flex-1 flex-col justify-center py-10">
        <h1 ref={heading} tabIndex={-1} className="text-2xl font-semibold tracking-tight focus:outline-none">{title}</h1>
        {lead && <p className="mt-2 break-words text-text-muted">{lead}</p>}
        <div className="mt-8 space-y-5">{children}</div>
      </main>
      {!user && <p className="text-sm text-text-muted">Looking for work? <Link className={link} to="/talent-signup">Join as talent</Link></p>}
    </div>
    <aside aria-label={step ? "Setup steps" : "What STECHAD HR covers"} className="hidden bg-primary text-white lg:block">
      <div className="sticky top-0 flex min-h-screen flex-col justify-center gap-10 px-14 py-10 xl:px-20">
        <p className="max-w-lg font-montserrat text-[2.25rem] font-semibold leading-[1.15] tracking-tight">{step ? "Ready in three steps." : "One place for your team."}</p>
        {step ? <Steps current={step} /> : <Modules />}
      </div>
    </aside>
  </div>;
}
