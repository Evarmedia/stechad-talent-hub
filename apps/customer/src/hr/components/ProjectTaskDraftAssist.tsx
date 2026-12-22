import { Button } from "@stechad/ui/button";
import api from "@stechad/platform-client/apiService";
import AiPreviewDialog from "./AiPreviewDialog";
import { useAiAvailable } from "../hooks/useAiAvailable";
import { useAiRequest } from "../hooks/useAiRequest";

export type DraftTask = { title: string; status: string; assignee: string };
export type ProjectDraftFields = { title: string; description?: string; start_date?: string; deadline?: string; team: string[]; tasks: { title: string }[] };

// "Draft tasks with AI" in the project form (chunk 11a): AI suggests up to 12 tasks from the project's details;
// the preview lists them, and "Use these" adds them to the task list. Nothing is saved until the form is.
export default function ProjectTaskDraftAssist({ fields, onUse }: { fields: ProjectDraftFields; onUse: (tasks: DraftTask[]) => void }) {
  const { available, organizationId } = useAiAvailable();
  const { open, busy, result, error, run, close } = useAiRequest<DraftTask[]>(organizationId);
  if (!available) return null;
  const title = fields.title.trim();
  const draft = () => void run(async () => (await api.post("projects/ai/tasks", {
    title, description: fields.description?.trim() || undefined, start_date: fields.start_date?.slice(0, 10) || undefined, deadline: fields.deadline?.slice(0, 10) || undefined,
    team: fields.team, existing_tasks: fields.tasks.map(task => task.title).filter(Boolean),
  })).data.tasks as DraftTask[]);
  return <div className="space-y-1">
    <Button type="button" variant="outline" size="sm" disabled={!title || busy} onClick={draft}>Draft tasks with AI</Button>
    <p className="text-xs text-muted-foreground">{title ? "Suggests tasks from the title, description, dates and team. You check them before they're added." : "Enter a project title first."}</p>
    <AiPreviewDialog open={open} title={`Suggested tasks: ${title}`} busy={busy} busyLabel="Drafting tasks…" error={error} canUse={Boolean(result?.length)} onClose={close} onRetry={draft}
      onUse={() => { if (result) onUse(result); close(); }}>
      {result && (result.length ? <ol className="list-decimal space-y-1 pl-5 text-sm">
        {result.map(task => <li key={task.title}>{task.title}{task.assignee && <span className="text-muted-foreground"> · {task.assignee}</span>}</li>)}
      </ol> : <p className="text-sm">No new tasks to suggest. Add more detail to the description and try again.</p>)}
      {result && result.length > 0 && <p className="mt-3 text-xs text-muted-foreground">They're added to the end of the task list as pending. Save the project to keep them.</p>}
    </AiPreviewDialog>
  </div>;
}
