import { Link } from "react-router-dom";
import { Briefcase, FileText, FolderKanban, ReceiptText, Video } from "lucide-react";
import { Badge } from "@stechad/ui/badge";
import { Button } from "@stechad/ui/button";
import ServerDataState from "../../../../components/ServerDataState";
import { useRemoteData } from "../../../../hooks/useRemoteData";
import { formatAmount } from "../../../lib/expenseTotals";
import { Figure, More, Panel, Quiet, Row, Status } from "../admin/components/overviewParts";
import { ago, sentence } from "../admin/overview";
import { longDate } from "../staff/myWork";
import { figureGrid, interviewNote, received, useCanVisit, type Applications, type Interviews, type RunningProjects } from "../work";
import { ApplicationCharts, ApplicationStatus, InterviewsPanel, ProjectNote, ProjectsPanel } from "../workParts";

const BASE = "/dashboard/talent";
// `recruitment` and `projects` are null when the plan leaves them out.
type Home = {
  user: { name: string; today: string };
  recruitment: null | { applications: Applications<{ id: string; job_title: string | null; status: string; at: string }>; interviews: Interviews };
  projects: RunningProjects | null;
  invoices: { paid: { currency: string; amount: number }[]; waiting: number; disputed: number };
  profile: { skills: string[]; availability: string | null; missing: string[] };
};
const month = (from: string, form: "short" | "long") => new Date(from).toLocaleDateString("en-GB", { month: form, year: form === "long" ? "numeric" : undefined, timeZone: "UTC" });

export default function TalentDashboard() {
  const home = useRemoteData<Home>("talents/dashboard"), canVisit = useCanVisit();
  if (!home.data) return <ServerDataState title="Dashboard" error={home.error} onRetry={home.reload} />;
  const { recruitment, projects, invoices, profile, user: { name, today } } = home.data;
  const open = [invoices.waiting && `${invoices.waiting} waiting`, invoices.disputed && `${invoices.disputed} disputed`].filter(Boolean).join(", ");
  return <div className="mx-auto max-w-[90rem] space-y-6 p-4 md:p-8">
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div><h1 className="text-2xl font-bold tracking-tight text-primary">Welcome, {name.split(" ")[0]}</h1><p className="mt-1 text-sm text-text-muted">{longDate(today)}</p></div>
      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline"><Link to={`${BASE}/invoices`}><ReceiptText aria-hidden />Submit invoice</Link></Button>
        {recruitment && canVisit(`${BASE}/jobs`) && <Button asChild className="bg-primary text-white hover:bg-primary/90"><Link to={`${BASE}/jobs`}><Briefcase aria-hidden />Browse jobs</Link></Button>}
      </div>
    </div>

    <div className={figureGrid(1 + (recruitment ? 2 : 0) + (projects ? 1 : 0))}>
      {recruitment && <Figure stacked icon={FileText} label="Applications" value={received(recruitment.applications)} to={`${BASE}/applications`}>{recruitment.applications.stages.pending} waiting for review</Figure>}
      {recruitment && <Figure stacked icon={Video} label="Upcoming interviews" value={recruitment.interviews.count} to={`${BASE}/interviews`}>{interviewNote(recruitment.interviews)}</Figure>}
      {projects && <Figure stacked icon={FolderKanban} label="Active projects" value={projects.active} to={`${BASE}/projects`}><ProjectNote projects={projects} /></Figure>}
      <Figure stacked icon={ReceiptText} label="Invoices paid" value={<span className={invoices.paid.length > 1 ? "text-lg sm:text-xl" : "max-sm:text-xl"}>{invoices.paid.map(({ amount, currency }) => formatAmount(amount, currency)).join(" · ") || "None yet"}</span>} to={`${BASE}/invoices`}>{open || "None waiting"}</Figure>
    </div>

    {recruitment && <ApplicationCharts applications={recruitment.applications} base={BASE} over="Applications sent" note="By month, last 6 months" rows={recruitment.applications.over_time.map(({ from, count }) => ({ tick: month(from, "short"), name: month(from, "long"), value: count }))} />}

    {recruitment && <div className="grid gap-6 xl:grid-cols-2">
      <Panel title="My applications" link={<More to={`${BASE}/applications`}>Applications</More>}>
        {recruitment.applications.latest.length ? <ul className="divide-y">{recruitment.applications.latest.map((row) => <Row key={row.id} title={row.job_title || "Job"} note={`Sent ${ago(row.at)}`}><ApplicationStatus>{row.status}</ApplicationStatus></Row>)}</ul> : <Quiet>Jobs you apply for appear here with their progress.</Quiet>}
      </Panel>
      <InterviewsPanel interviews={recruitment.interviews} base={BASE} />
    </div>}

    <div className={projects ? "grid gap-6 xl:grid-cols-2" : ""}>
      {projects && <ProjectsPanel projects={projects} base={BASE} />}
      <Panel title="My profile" link={<More to={`${BASE}/profile`}>Profile</More>}>
        <dl className="space-y-4 text-sm">
          {profile.availability && <div className="flex items-center justify-between gap-3"><dt className="text-text-muted">Availability</dt><dd><Status tone={profile.availability === "available" ? "green" : "quiet"}>{sentence(profile.availability)}</Status></dd></div>}
          <div><dt className="text-text-muted">Skills</dt><dd className="mt-1.5 flex flex-wrap gap-1.5">{profile.skills.length ? profile.skills.map((skill) => <Badge key={skill} variant="outline" className="font-medium">{skill}</Badge>) : "None added yet"}</dd></div>
          <div><dt className="text-text-muted">Still missing</dt><dd className="mt-1 font-medium">{profile.missing.join(", ") || "Nothing, your profile is complete"}</dd></div>
        </dl>
      </Panel>
    </div>
  </div>;
}
