// Whether a job shows on the organization's public talent page and job board. People allowed to publish
// (owners, admins, HR administrators, roles given "Publish jobs publicly") get the switch; everyone else is told who sees the job.
export function PublicJobOption({ id, checked, onChange, canPublish, current }: { id: string; checked: boolean; onChange: (checked: boolean) => void; canPublish: boolean; current?: boolean }) {
  if (!canPublish) return <p className="rounded-md border border-border bg-muted p-3 text-sm text-text-muted">
    {current ? "This job is on your public talent page and job board. Only people allowed to publish jobs can change that." : "Only approved talent in your pool see this job. Someone allowed to publish jobs, such as an administrator, can show it on your public talent page."}
  </p>;
  return <div className="flex items-start gap-3 rounded-md border border-border p-3">
    <input id={id} type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer accent-primary" checked={checked} onChange={(event) => onChange(event.target.checked)} aria-describedby={`${id}-help`} />
    <div className="text-sm"><label htmlFor={id} className="font-medium">Show on your public talent page and job board</label>
      <p id={`${id}-help`} className="text-text-muted">Anyone can see it there. Turn this off to show it only to approved talent in your pool.</p></div>
  </div>;
}
// The badge beside a job that only the organization's approved talent can see.
export const NotPublicBadge = ({ job }: { job: { show_on_talent_page?: boolean } }) => job.show_on_talent_page === false
  ? <span className="inline-flex items-center rounded-full border border-border px-2 py-0.5 text-xs font-medium text-text-muted" title="Only approved talent in your pool see this job">Not public</span> : null;
