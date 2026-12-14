import { money } from '@stechad/platform-client/contracts/billing';

type Entry = { organization_id: string; organization_name: string; from_version: number };
export type Preview = { notice_days: number; not_before: string; moving: (Entry & { seats: number; price_from: number; price_to: number })[]; skipped: (Entry & { reason: string })[]; scheduled: number };

const reasons: Record<string, string> = {
  trial: 'On a free trial',
  own_change: 'Has its own scheduled plan change',
  seats: 'Its seats don’t fit this version',
  canceling: 'Cancelling at the end of the period',
  already_moving: 'Already moving here',
  organization_inactive: 'Organization is not active',
  suspended: 'Subscription suspended',
  canceled: 'Subscription canceled',
  incomplete: 'Checkout not finished',
};
const day = (value: string) => new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const change = (from: number, to: number) => from === to ? money(to) : `${money(from)} → ${money(to)}`;

// Who a plan move takes along, and who it leaves where they are, before the admin confirms.
export default function MovePreview({ preview }: { preview: Preview | null }) {
  if (!preview) return <p className="text-sm text-muted-foreground" role="status">Loading the organizations on older versions…</p>;
  const rises = preview.moving.filter((entry) => entry.price_to > entry.price_from).length;
  return <div className="space-y-4 text-sm">
    <p>{preview.moving.length === 0 ? 'No subscription can move to this version now.' : `${preview.moving.length} ${preview.moving.length === 1 ? 'organization moves' : 'organizations move'} at their first renewal on or after ${day(preview.not_before)} (${preview.notice_days} days’ notice). Each gets an email notice.`}{rises > 0 && ` For ${rises === preview.moving.length ? (rises === 1 ? "it" : "all of them") : rises === 1 ? "one of them" : `${rises} of them`} the price goes up; if they renew automatically, that pauses until an owner turns it back on.`}</p>
    {preview.moving.length > 0 && <section aria-labelledby="move-moving"><h3 id="move-moving" className="font-medium">Moving</h3>
      <ul className="mt-1 divide-y rounded-md border">{preview.moving.map((entry) => <li key={entry.organization_id} className="flex flex-wrap justify-between gap-2 px-3 py-2"><span>{entry.organization_name} <span className="text-muted-foreground">· from version {entry.from_version}, {entry.seats} seats</span></span><span className="tabular-nums">{change(entry.price_from, entry.price_to)} / month</span></li>)}</ul></section>}
    {preview.skipped.length > 0 && <section aria-labelledby="move-skipped"><h3 id="move-skipped" className="font-medium">Staying where they are</h3>
      <ul className="mt-1 divide-y rounded-md border">{preview.skipped.map((entry) => <li key={entry.organization_id} className="flex flex-wrap justify-between gap-2 px-3 py-2"><span>{entry.organization_name} <span className="text-muted-foreground">· version {entry.from_version}</span></span><span className="text-muted-foreground">{reasons[entry.reason] ?? entry.reason}</span></li>)}</ul></section>}
  </div>;
}
