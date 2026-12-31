// What the manager's and the talent's dashboards both show: applications, interviews and running projects.
import { Video } from "lucide-react";
import { Button } from "@stechad/ui/button";
import { Breakdown, Columns, Meter, More, Panel, Quiet, Row, Status, type Column } from "./admin/components/overviewParts";
import { applicationParts, count, sentence, shortDate } from "./admin/overview";
import { received, when, type Applications, type Interviews, type RunningProjects } from "./work";

export const ApplicationStatus = ({ children }: { children: string }) => <Status tone={children === "pending" ? "amber" : children === "accepted" ? "green" : "quiet"}>{children === "pending" ? "Waiting" : sentence(children)}</Status>;

export function ApplicationCharts({ applications, base, over, note, rows }: { applications: Applications<unknown>; base: string; over: string; note: string; rows: Column[] }) {
  const total = received(applications);
  return <div className="grid gap-6 xl:grid-cols-2">
    <Panel title="Applications by stage" note="Where every application stands" link={<More to={`${base}/applications`}>Applications</More>}>
      {total ? <Breakdown parts={applicationParts(applications.stages)} value={String(total)} caption={total === 1 ? "application" : "applications"} /> : <Quiet>No applications yet.</Quiet>}
    </Panel>
    <Panel title={over} note={note}><Columns rows={rows} one="application" empty={`None in the ${note.split(", ")[1]}.`} /></Panel>
  </div>;
}

export function InterviewsPanel({ interviews, base, withCandidate }: { interviews: Interviews; base: string; withCandidate?: boolean }) {
  return <Panel title="Upcoming interviews" link={<More to={`${base}/interviews`}>Interviews</More>}>
    {interviews.next.length ? <ul className="divide-y">{interviews.next.map(({ id, candidate, job_title, at, duration, link }) => {
      const job = job_title || "Interview", title = withCandidate ? candidate || "Unnamed applicant" : job;
      return <Row key={id} title={title} note={[withCandidate && job, when(at), duration && `${duration} min`].filter(Boolean).join(" · ")}>
        {link ? <Button asChild size="sm" variant="outline"><a href={/^https?:\/\//i.test(link) ? link : `https://${link}`} target="_blank" rel="noreferrer" aria-label={`Join the meeting: ${title}, ${when(at)}`}><Video aria-hidden />Join</a></Button> : <span className="text-xs text-text-muted">No link yet</span>}
      </Row>;
    })}</ul> : <Quiet>No interviews coming up.</Quiet>}
  </Panel>;
}

export function ProjectsPanel({ projects, base }: { projects: RunningProjects; base: string }) {
  return <Panel title="My projects" note={`${projects.active} active, ${projects.completed} completed`} link={<More to={`${base}/projects`}>Projects</More>}>
    {projects.list.length ? <ul className="space-y-5">{projects.list.map(({ id, title, status, progress, deadline, overdue }) => <li key={id} className="text-sm">
      <div className="mb-1.5 flex items-start justify-between gap-3"><span className="min-w-0 font-medium">{title}</span><span className="tabular-nums">{progress}%</span></div>
      <Meter value={progress} total={100} label={`${title}, progress`} className="h-1.5" />
      <p className="mt-1.5 text-xs text-text-muted">{sentence(status)} · {deadline ? overdue ? <span className="font-medium text-red-700">Overdue since {shortDate(deadline)}</span> : `Due ${shortDate(deadline)}` : "No deadline"}</p>
    </li>)}</ul> : <Quiet>No active projects.</Quiet>}
  </Panel>;
}
export const ProjectNote = ({ projects: { overdue, active } }: { projects: RunningProjects }) => overdue ? <span className="font-medium text-red-700">{overdue} overdue</span> : <>{active ? "None overdue" : "Nothing running"}</>;
