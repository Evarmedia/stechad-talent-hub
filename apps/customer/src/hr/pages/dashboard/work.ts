import { useAuthContext } from "../../../hooks/useAuthContext";
import { canVisitHRPath } from "../../lib/permissions";
import { count } from "./admin/overview";

// What the server sends the manager's and the talent's dashboards, and how both write it.
export type Applications<Latest> = { stages: { pending: number; in_progress: number; accepted: number; rejected: number }; over_time: { from: string; count: number }[]; latest: Latest[] };
export type Interviews = { count: number; next: { id: string; candidate: string | null; job_title: string | null; at: string; duration: number | null; link: string | null }[] };
export type RunningProjects = { active: number; overdue: number; completed: number; list: { id: string; title: string; status: string; progress: number; deadline: string | null; overdue: boolean }[] };
export const received = ({ stages }: Applications<unknown>) => stages.pending + stages.in_progress + stages.accepted + stages.rejected;
export const when = (at: string) => new Date(at).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true });
// A page the plan or the person's role leaves out gets no button.
export const useCanVisit = () => { const { user } = useAuthContext(); return (path: string) => canVisitHRPath(user, path); };
export const interviewNote = ({ next }: Interviews) => next[0] ? `Next: ${when(next[0].at)}` : "None scheduled";
export const applicationNote = (applications: Applications<unknown>, verb: string) => received(applications) ? `of ${count(received(applications), "application")} ${verb}` : "No applications yet";
// Two or three figures fill the row as well as four do.
export const figureGrid = (figures: number) => `grid grid-cols-2 gap-3 sm:gap-4 ${figures === 4 ? "xl:grid-cols-4" : figures === 3 ? "xl:grid-cols-3" : ""}`;
