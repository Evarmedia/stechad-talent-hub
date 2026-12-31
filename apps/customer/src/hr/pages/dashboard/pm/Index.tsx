import { Link } from "react-router-dom";
import { Briefcase, CalendarDays, FileText, FolderKanban, ReceiptText, Video } from "lucide-react";
import { Button } from "@stechad/ui/button";
import ServerDataState from "../../../../components/ServerDataState";
import { useAuthContext } from "../../../../hooks/useAuthContext";
import { useRemoteData } from "../../../../hooks/useRemoteData";
import { useApprovals } from "../../../hooks/useApprovals";
import { can } from "../../../lib/permissions";
import DecisionList from "../admin/components/DecisionList";
import { Figure, Initials, More, Panel, Quiet, Row, Status } from "../admin/components/overviewParts";
import { ago, count, sentence, shortDate, weekColumns } from "../admin/overview";
import { AttendanceFigure, ClockCard, OwnWorkPanels, type OwnWork } from "../staff/components/OwnWork";
import { longDate, useFollow } from "../staff/myWork";
import { applicationNote, figureGrid, interviewNote, useCanVisit, type Applications, type Interviews, type RunningProjects } from "../work";
import { ApplicationCharts, ApplicationStatus, InterviewsPanel, ProjectNote, ProjectsPanel } from "../workParts";

const BASE = "/dashboard/pm";
// `recruitment` and `projects` are null when the plan or the role leaves them out.
type Home = OwnWork & {
  user: { name: string; today: string };
  recruitment: null | {
    applications: Applications<{ id: string; name: string; job_title: string | null; status: string; at: string }>; interviews: Interviews;
    jobs: { active: number; list: { id: string; title: string; status: string; posted_at: string; applications: number }[] };
  };
  projects: RunningProjects | null;
};

export default function PMDashboard() {
  const { user: me } = useAuthContext(), home = useRemoteData<Home>("pm/dashboard"), { refresh } = home, approvals = useApprovals(), canVisit = useCanVisit();
  useFollow(refresh);
  if (!home.data) return <ServerDataState title="Dashboard" error={home.error} onRetry={home.reload} />;
  const { recruitment, projects, user: { name, today } } = home.data;
  return <div className="mx-auto max-w-[90rem] space-y-6 p-4 md:p-8">
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div><h1 className="text-2xl font-bold tracking-tight text-primary">Welcome, {name.split(" ")[0]}</h1><p className="mt-1 text-sm text-text-muted">{longDate(today)}</p></div>
      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline"><Link to={`${BASE}/leave`}><CalendarDays aria-hidden />Request leave</Link></Button>
        {can(me, "submit_expenses") && <Button asChild variant="outline"><Link to={`${BASE}/expenses`}><ReceiptText aria-hidden />Submit expense</Link></Button>}
        {recruitment && canVisit(`${BASE}/post-job`) && <Button asChild className="bg-primary text-white hover:bg-primary/90"><Link to={`${BASE}/post-job`}><Briefcase aria-hidden />Post job</Link></Button>}
      </div>
    </div>

    <ClockCard summary={home.data.attendanceSummary} refresh={refresh} />

    <div className={figureGrid(1 + (recruitment ? 2 : 0) + (projects ? 1 : 0))}>
      {recruitment && <Figure stacked icon={FileText} label="Applications to review" value={recruitment.applications.stages.pending} to={`${BASE}/applications`}>{applicationNote(recruitment.applications, "received")}</Figure>}
      {recruitment && <Figure stacked icon={Video} label="Upcoming interviews" value={recruitment.interviews.count} to={`${BASE}/interviews`}>{interviewNote(recruitment.interviews)}</Figure>}
      {projects && <Figure stacked icon={FolderKanban} label="Active projects" value={projects.active} to={`${BASE}/projects`}><ProjectNote projects={projects} /></Figure>}
      <AttendanceFigure month={home.data.attendanceSummary} />
    </div>

    {recruitment && <ApplicationCharts applications={recruitment.applications} base={BASE} over="Applications received" note="By week, last 8 weeks" rows={weekColumns(recruitment.applications.over_time)} />}

    {approvals.canReview && <DecisionList approvals={approvals} />}

    {recruitment && <div className="grid gap-6 xl:grid-cols-2">
      <Panel title="Latest applicants" link={<More to={`${BASE}/applications`}>Applications</More>}>
        {recruitment.applications.latest.length ? <ul className="divide-y">{recruitment.applications.latest.map((row) => <Row key={row.id} lead={<Initials name={row.name} />} title={row.name} note={`${row.job_title || "Job"} · ${ago(row.at)}`}><ApplicationStatus>{row.status}</ApplicationStatus></Row>)}</ul> : <Quiet>People who apply for your jobs appear here.</Quiet>}
      </Panel>
      <InterviewsPanel interviews={recruitment.interviews} base={BASE} withCandidate />
    </div>}

    <div className={recruitment && projects ? "grid gap-6 xl:grid-cols-2" : ""}>
      {projects && <ProjectsPanel projects={projects} base={BASE} />}
      {recruitment && <Panel title="My jobs" note={`${recruitment.jobs.active} active`} link={<More to={`${BASE}/manage-jobs`}>Manage jobs</More>}>
        {recruitment.jobs.list.length ? <ul className="divide-y">{recruitment.jobs.list.map((job) => <Row key={job.id} title={job.title} note={`Posted ${shortDate(job.posted_at)} · ${count(job.applications, "application")}`}><Status tone={job.status === "active" ? "green" : "quiet"}>{sentence(job.status)}</Status></Row>)}</ul> : <Quiet>Jobs you post appear here.</Quiet>}
      </Panel>}
    </div>

    <OwnWorkPanels own={home.data} today={today} />
  </div>;
}
