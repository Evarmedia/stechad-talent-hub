import { useEffect, type ReactNode } from 'react';
import { Button } from '@stechad/ui/button';
import { Card, CardContent } from '@stechad/ui/card';

export type ListState<Status extends string> = { status: Status; page: number };
export const PAGE_SIZE = 25;

// What the two lists on the Payroll page share: a filter, the loading, empty and error states, and paging.
export default function PayrollList<Status extends string>({ id, title, intro, statuses, counts, state, onState, remote, total, empty, children }: {
  id: string; title: string; intro: string; statuses: readonly (readonly [Status, string])[]; counts?: Record<string, number>; state: ListState<Status>; onState: (next: ListState<Status>) => void;
  remote: { fresh: boolean; loading: boolean; error: string; reload: () => void }; total: number; empty: string; children: ReactNode;
}) {
  const { fresh, loading, error, reload } = remote, { status, page } = state, last = Math.max(1, Math.ceil(total / PAGE_SIZE));
  // The last page can empty while someone is on it.
  useEffect(() => { if (fresh && page > last) onState({ status, page: last }); }, [fresh, page, last, status, onState]);
  return <Card><CardContent className="space-y-4 pt-6"><section aria-labelledby={id} aria-busy={loading} className="space-y-4">
    <div className="space-y-1"><h2 id={id} tabIndex={-1} className="text-lg font-semibold">{title}</h2><p className="max-w-2xl text-sm text-muted-foreground">{intro}</p></div>
    <div role="group" aria-label={`Show ${title.toLowerCase()}`} className="flex flex-wrap gap-2">{statuses.map(([key, label]) => <Button key={key || 'all'} type="button" size="sm" aria-pressed={status === key} variant={status === key ? 'default' : 'outline'} onClick={() => onState({ status: key, page: 1 })}>{label}{counts?.[key] !== undefined && ` (${counts[key]})`}</Button>)}</div>
    {error && <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-destructive"><p>{error}</p><Button size="sm" variant="outline" onClick={reload}>Try again</Button></div>}
    {!fresh ? !error && <p role="status" className="text-sm">Loading {title.toLowerCase()}…</p>
      : !total ? <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">{empty}</p>
        : <ul aria-label={title} className="divide-y rounded-lg border">{children}</ul>}
    {total > PAGE_SIZE && <div className="flex flex-wrap items-center justify-between gap-3 text-sm"><p>{total} in all · Page {page} of {last}</p>
      <div className="flex gap-2"><Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onState({ status, page: page - 1 })}>Previous page</Button><Button variant="outline" size="sm" disabled={page >= last} onClick={() => onState({ status, page: page + 1 })}>Next page</Button></div></div>}
  </section></CardContent></Card>;
}
