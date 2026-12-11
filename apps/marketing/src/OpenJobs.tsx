import { useEffect, useState } from 'react';
import { appLink, type HostConfig } from './hosts';

type PublicJob = { jobs_id: string; title: string; location: string | null; employment_type: string | null; remote: boolean | null };
type State = { status: 'loading' } | { status: 'ready'; jobs: PublicJob[] } | { status: 'failed' };
const apiBase = () => (import.meta.env.VITE_BACKEND_URL || '/api').replace(/\/$/, '');

// Public, unauthenticated listing; applying needs a talent sign-in in the app.
export default function OpenJobs({ config }: { config: HostConfig }) {
  const [state, setState] = useState<State>({ status: 'loading' });
  useEffect(() => {
    const controller = new AbortController();
    fetch(`${apiBase()}/jobs?limit=6`, { signal: controller.signal, headers: { Accept: 'application/json' } })
      .then(async response => { if (!response.ok) throw new Error(String(response.status)); return response.json(); })
      .then(body => setState({ status: 'ready', jobs: Array.isArray(body?.data?.jobs) ? body.data.jobs : [] }))
      .catch(() => { if (!controller.signal.aborted) setState({ status: 'failed' }); });
    return () => controller.abort();
  }, []);
  const signIn = <><a className="font-semibold text-primary underline" href={appLink(config, '/login')}>Sign in</a> to apply.</>;
  return <section className="mt-6 space-y-3" aria-labelledby="open-jobs-title">
    <h2 id="open-jobs-title" className="font-semibold text-text-main">Open jobs</h2>
    {state.status === 'loading' && <p role="status" className="text-sm text-text-muted">Loading open jobs…</p>}
    {state.status === 'failed' && <p className="text-sm text-text-muted">Open jobs can't be shown right now. {signIn}</p>}
    {state.status === 'ready' && (state.jobs.length ? <>
      <ul className="space-y-2">{state.jobs.map(job => <li key={job.jobs_id} className="rounded-md border border-border p-3 text-sm"><p className="font-medium text-text-main">{job.title}</p><p className="text-text-muted">{[job.location, job.employment_type?.replace(/_/g, ' '), job.remote ? 'Remote' : null].filter(Boolean).join(' · ')}</p></li>)}</ul>
      <p className="text-sm text-text-muted">{signIn}</p>
    </> : <p className="text-sm text-text-muted">No open jobs right now. Join as talent to hear about new ones.</p>)}
  </section>;
}
