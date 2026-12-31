import { useCallback, useEffect, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Banknote, CalendarClock, Clock3, FileText, Inbox, Upload, UserCheck, UserPlus, Users } from "lucide-react";
import { Button } from "@stechad/ui/button";
import { Card } from "@stechad/ui/card";
import { Skeleton } from "@stechad/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@stechad/ui/tabs";
import ServerDataState from "../../../../components/ServerDataState";
import { useAuthContext } from "../../../../hooks/useAuthContext";
import { useRoleTitle } from "../../../hooks/useRoleTitle";
import { useRemoteData } from "../../../../hooks/useRemoteData";
import type { AdminOverview } from "../../../../types/dashboard";
import { useApprovals } from "../../../hooks/useApprovals";
import { canOpenPayroll, usePayroll } from "../../../hooks/usePayroll";
import { can, canUseHRSurface, tracksAttendance } from "../../../lib/permissions";
import { monthName } from "../../../lib/payMonths";
import { onWorkforceChange } from "../../../lib/workforceChanged";
import DecisionList from "./components/DecisionList";
import PinnedAnswers from "./components/PinnedAnswers";
import { Breakdown, Columns, Figure, Initials, LoadError, Meter, More, Panel, Quiet, Row, Status } from "./components/overviewParts";
import { activity, ago, applicationParts, approvalMix, count, naira, nextPayday, payParts, percent, sentence, shortDate, weekColumns } from "./overview";
import { ClockCard } from "../staff/components/OwnWork";
import { useFollow, weekday, type AttendanceSummary } from "../staff/myWork";
import RunBadge from "./payroll/RunBadge";
import type { RunsPage } from "./payroll/types";

type Logs = { logs: { audit_log_id: string; actor_name?: string; action: string; target_type: string; occurred_at: string }[] };
const DEPARTMENTS = 6;

// Admins clock in here too. The figures below count them, so they are read again with the clock.
function MyClock({ onChange }: { onChange: () => Promise<void> }) {
  const own = useRemoteData<{ summary: AttendanceSummary }>("staff/attendance"), { refresh } = own;
  useFollow(refresh);
  const both = useCallback(async () => { await Promise.all([refresh(), onChange()]); }, [refresh, onChange]);
  if (own.data) return <ClockCard summary={own.data.summary} refresh={both} />;
  return own.error ? <Card className="p-5"><LoadError message={own.error} onRetry={own.reload} /></Card> : <Skeleton className="h-[86px]" />;
}

export default function AdminDashboard() {
  const { user, organizations, activeOrganizationId } = useAuthContext();
  const title = useRoleTitle();
  const superAdmin = canUseHRSurface(user, ["super_admin"]);
  const overview = useRemoteData<AdminOverview>("admin/dashboard"), { refresh } = overview;
  useEffect(() => onWorkforceChange(refresh), [refresh]); // the Assistant can clock someone in while this page is open
  const approvals = useApprovals();
  const payrollAllowed = canOpenPayroll(usePayroll().data);
  const runs = useRemoteData<RunsPage>(payrollAllowed ? "payroll/runs" : null, { page: 1, size: 6 });
  const pay = useRemoteData<{ payday: number }>(payrollAllowed ? "payroll/settings" : null);
  // The status is read once, when the app opens. A refusal here means payroll was closed since.
  const payrollOpen = payrollAllowed && !(runs.error && ["PAYROLL_OFF", "FEATURE_NOT_ENTITLED", "PAYROLL_FORBIDDEN"].includes(runs.code));
  const logs = useRemoteData<Logs>(superAdmin ? "admin/audit-logs" : null, { page: 1 });

  if (!overview.data) return <ServerDataState title="Overview" error={overview.error} onRetry={overview.reload} />;

  const { statistics: totals, people, applications, applicationsByWeek, recentActivity } = overview.data;
  const run = payrollOpen ? runs.data?.runs.find((each) => each.status !== "cancelled") : undefined;
  const runPath = `/admin/payroll/runs/${run?.id}`;
  const organization = organizations?.find((each: { organization_id: string; name: string }) => each.organization_id === activeOrganizationId)?.name;
  // Payroll takes the place of applications for people who can open it, once there is one.
  // Nothing about pay shows until its status says it is on: an unreadable status may well mean it is off.
  const payrollError = payrollOpen && runs.error ? runs : null;
  const payrollLoading = payrollOpen && !payrollError && !runs.data;
  const showPayroll = Boolean(run || payrollError || payrollLoading);
  const showApplications = applications && (!showPayroll || !approvals.canReview);
  const figures = 2 + Number(approvals.canReview) + Number(showPayroll) + Number(Boolean(showApplications));
  const hidden = people.departments.length - DEPARTMENTS;

  return <div className="space-y-6 p-4 md:p-8">
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-primary">Overview</h1>
        <p className="mt-1 text-sm text-text-muted">{organization && `${organization} · `}{new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lagos" })}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {tracksAttendance(user) && <Button asChild variant="outline"><Link to="/attendance"><Clock3 aria-hidden />My attendance</Link></Button>}
        {can(user, "manage_staff") && <>
          <Button asChild variant="outline"><Link to="/admin/workforce/import"><Upload aria-hidden />Import people</Link></Button>
          <Button asChild className="bg-primary text-white hover:bg-primary/90"><Link to="/admin/workforce?invite=1"><UserPlus aria-hidden />Invite member</Link></Button>
        </>}
      </div>
    </div>

    {tracksAttendance(user) && <MyClock onChange={refresh} />}

    <div className={`grid gap-4 sm:grid-cols-2 ${figures === 4 ? "xl:grid-cols-4" : "xl:grid-cols-3"}`}>
      <Figure icon={Users} label="People" value={people.total} to="/admin/workforce">{count(people.inactive, "inactive account")}</Figure>
      <Figure icon={UserCheck} label="Clocked in today" value={people.present} to="/admin/workforce">
        <span className="mb-1.5 block">{percent(people.present, people.active)}% of {count(people.active, "active person", "active people")}</span><Meter value={people.present} total={people.active} label="Clocked in today" className="h-1.5" />
      </Figure>
      {approvals.canReview && <Figure icon={Inbox} label="Waiting for approval" value={approvals.items?.length ?? "–"} to="/admin/workforce?tab=approvals">{approvals.items ? approvalMix(approvals.items) || "Nothing to decide" : approvals.error ? "Could not load" : "Loading…"}</Figure>}
      {showPayroll && <Figure icon={Banknote} label="Payroll, take-home" value={run ? naira(run.totals.net_minor) : "–"} to={run ? runPath : "/admin/payroll"}>{run ? <span className="flex flex-wrap items-center gap-2">{monthName(run.period)}<RunBadge run={run} /></span> : payrollError ? "Could not load" : "Loading…"}</Figure>}
      {showApplications && <Figure icon={FileText} label="Applications to review" value={applications.pending} to="/admin/applications">of {totals.totalApplications} received, {totals.newApplicationsThisMonth} in 30 days</Figure>}
    </div>

    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-3 xl:grid-cols-6">
      <Total label="Users" value={totals.totalUsers} note={`${totals.newUsersThisMonth} new in 30 days`} />
      <Total label={title("talent", true)} value={totals.totalTalents} />
      <Total label={title("project_manager", true)} value={totals.totalProjectManagers} />
      <Total label="Jobs" value={totals.totalJobs ?? "–"} note={totals.totalJobs === null ? "Not in your plan" : `${totals.openJobs} open`} />
      <Total label="Applications" value={totals.totalApplications ?? "–"} note={totals.totalApplications === null ? "Not in your plan" : `${totals.newApplicationsThisMonth} new in 30 days`} />
      <Total label="Deleted users" value={totals.softDeletedUsers} note="History kept" />
    </dl>

    <div className="grid gap-6 xl:grid-cols-2">
      <Panel title="Attendance today" note="People clocked in, by department" link={<More to="/admin/workforce">People</More>}
        footer={people.active > 0 && <p className="text-sm text-text-muted"><span className="font-medium text-foreground">{people.active - people.present}</span> not clocked in yet{hidden > 0 && `. ${count(hidden, "smaller department")} not shown.`}</p>}>
        {people.departments.length ? <ul className="space-y-3">{people.departments.slice(0, DEPARTMENTS).map((row) => <li key={row.name} className="grid grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)_auto] items-center gap-3 text-sm">
          <span className="truncate" title={row.name}>{row.name}</span><Meter value={row.present} total={row.total} label={`${row.name}, clocked in`} /><span className="min-w-[3.75rem] text-right tabular-nums text-text-muted"><span className="font-medium text-foreground">{row.present}</span> of {row.total}</span>
        </li>)}</ul> : <Quiet>No active people yet.</Quiet>}
      </Panel>
      {payrollError ? <Panel title="Payroll summary"><LoadError message={payrollError.error} onRetry={payrollError.reload} /></Panel>
        : payrollLoading ? <Panel title="Payroll summary"><Quiet>Loading…</Quiet></Panel>
        : run ? <Panel title="Payroll summary" note={`${monthName(run.period)}, gross pay ${naira(run.totals.gross_minor)}`} link={<More to="/admin/payroll">Payroll</More>}
          footer={<>
            {pay.error && <p className="text-sm text-text-muted">The next payday could not load.</p>}
            {pay.data && <p className="flex items-center gap-2.5 text-sm"><CalendarClock className="h-4 w-4 text-text-muted" aria-hidden /><span className="text-text-muted">Next payday</span><span className="font-medium">{shortDate(nextPayday(pay.data.payday))}</span></p>}
            <Button asChild size="sm" variant="outline"><Link to={runPath}>{run.status === "submitted" ? "Review payroll" : "Open payroll"}</Link></Button>
          </>}>
          <Breakdown parts={payParts(run.totals)} value={`${percent(run.totals.net_minor, run.totals.gross_minor)}%`} caption="taken home" format={naira} />
        </Panel>
        : applications && <Panel title="Applications" note="Where every application stands" link={<More to="/admin/applications">Applications</More>}
          footer={<p className="text-sm text-text-muted"><span className="font-medium text-foreground">{totals.openJobs}</span> open {totals.openJobs === 1 ? "job" : "jobs"}, {totals.newJobsThisMonth} posted in 30 days</p>}>
          {totals.totalApplications ? <Breakdown parts={applicationParts(applications)} value={String(totals.totalApplications)} caption="applications" /> : <Quiet>No applications yet.</Quiet>}
        </Panel>}
    </div>

    <div className={applicationsByWeek ? "grid gap-6 xl:grid-cols-2" : ""}>
      <Panel title="Clocked in" note="People, last 10 working days" link={<More to="/admin/workforce">People</More>}>
        <Columns one="person" many="people" empty="Nobody clocked in on these days." rows={people.working_days.map(({ date, present }) => ({ tick: shortDate(date), name: `${weekday(date)} ${shortDate(date)}`, value: present }))} />
      </Panel>
      {applicationsByWeek && <Panel title="Applications received" note="By week, last 8 weeks" link={<More to="/admin/applications">Applications</More>}>
        <Columns one="application" empty="None in the last 8 weeks." rows={weekColumns(applicationsByWeek)} />
      </Panel>}
    </div>

    {approvals.canReview && <DecisionList approvals={approvals} />}

    {people.newest.length > 0 && <section aria-labelledby="newest" className="space-y-3">
      <div className="flex items-baseline justify-between gap-4"><h2 id="newest" className="text-base font-semibold">Newest people</h2><More to="/admin/workforce">All people</More></div>
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{people.newest.map((person) => <li key={person.id}><Card className="h-full p-4">
        <div className="flex items-start gap-3"><Initials name={person.name} className="h-10 w-10" /><div className="min-w-0"><p className="truncate font-medium">{person.name}</p><p className="truncate text-sm text-text-muted">{person.job_title || "No job title"}</p><p className="mt-0.5 text-xs text-text-muted">{person.employee_id ? `${person.employee_id}, joined` : "Joined"} {shortDate(person.joined_at)}</p></div></div>
        <div className="mt-4 flex items-center justify-between gap-2 border-t pt-3 text-xs text-text-muted"><span className="truncate">{person.department}</span><Status tone={person.present ? "green" : "quiet"}>{person.present ? "Present" : "Not clocked in"}</Status></div>
      </Card></li>)}</ul>
    </section>}

    <PinnedAnswers />

    <div className={superAdmin ? "grid gap-6 xl:grid-cols-2" : ""}>
      <Latest {...recentActivity} />
      {superAdmin && <Panel title="Recent activity" note="From the audit log" link={<More to="/admin/audit-logs">Audit log</More>}>
        {logs.error ? <LoadError message={logs.error} onRetry={logs.reload} /> : !logs.data ? <Quiet>Loading…</Quiet> : !logs.data.logs.length ? <Quiet>Nothing recorded yet.</Quiet>
          : <ul className="divide-y">{logs.data.logs.slice(0, 5).map((log) => <Row key={log.audit_log_id} title={activity(log.action, log.target_type)} note={log.actor_name || "System"}><span className="text-xs text-text-muted">{ago(log.occurred_at)}</span></Row>)}</ul>}
      </Panel>}
    </div>
  </div>;
}

const Total = ({ label, value, note }: { label: string; value: ReactNode; note?: string }) => <div className="bg-white px-5 py-3.5">
  <dt className="text-xs text-text-muted">{label}</dt>
  <dd className="mt-0.5 flex flex-wrap items-baseline gap-x-2"><span className="text-lg font-semibold">{value}</span>{note && <span className="text-xs text-text-muted">{note}</span>}</dd>
</div>;

function Latest({ recentTalents, recentJobs, recentProjects }: AdminOverview["recentActivity"]) {
  const title = useRoleTitle();
  return <Card className="min-w-0 p-5"><Tabs defaultValue="talents">
    <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-base font-semibold">Latest</h2>
      <TabsList className="[&>button]:border-0 [&>button]:bg-transparent [&>button[data-state=active]]:bg-white [&>button[data-state=active]]:text-primary"><TabsTrigger value="talents">{title("talent", true)}</TabsTrigger><TabsTrigger value="jobs">Jobs</TabsTrigger><TabsTrigger value="projects">Projects</TabsTrigger></TabsList></div>
    <TabsContent value="talents">
      {recentTalents.length ? <ul className="divide-y">{recentTalents.map((talent) => { const name = `${talent.user.first_name || ""} ${talent.user.last_name || ""}`.trim() || "Unnamed person"; return <Row key={talent.talent_id} title={name} note={talent.user.country || "No country given"} lead={<Initials name={name} className="h-8 w-8" />}><Status tone={talent.is_vetted ? "green" : "amber"}>{talent.is_vetted ? "Vetted" : "Not vetted"}</Status></Row>; })}</ul> : <Quiet>No {title("talent", true)} yet.</Quiet>}
      <More to="/admin/talents">All {title("talent", true)}</More>
    </TabsContent>
    <TabsContent value="jobs">
      {recentJobs.length ? <ul className="divide-y">{recentJobs.map((job) => <Row key={job.jobs_id} title={job.title} note={job.posted_at ? `Posted ${shortDate(job.posted_at)}` : sentence(job.status)}><span className="tabular-nums text-text-muted">{count(job.applications_count || 0, "application")}</span></Row>)}</ul> : <Quiet>No jobs yet.</Quiet>}
      <More to="/admin/jobs">All jobs</More>
    </TabsContent>
    <TabsContent value="projects">
      {recentProjects.length ? <ul className="divide-y">{recentProjects.map((project) => <Row key={project.projects_id} title={project.title} note={count(project.team?.length || 0, "member")}><Status tone={project.status === "completed" ? "green" : project.status === "on_hold" ? "amber" : "quiet"}>{sentence(project.status)}</Status></Row>)}</ul> : <Quiet>No projects yet.</Quiet>}
      <More to="/admin/projects">All projects</More>
    </TabsContent>
  </Tabs></Card>;
}
