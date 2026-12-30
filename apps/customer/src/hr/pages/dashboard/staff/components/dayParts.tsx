import { Fragment, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { ChevronDown, ExternalLink } from "lucide-react";
import { Badge } from "@stechad/ui/badge";
import { Button } from "@stechad/ui/button";
import api from "@stechad/platform-client/apiService";
import { cn } from "@stechad/ui/lib/utils";
import { useRemoteData } from "../../../../../hooks/useRemoteData";
import { LoadError } from "../../admin/components/overviewParts";
import { count, shortDate } from "../../admin/overview";
import { weekday, type Entry } from "../myWork";
import { dayTime, endedBy, lastOf, length, sessionsOf, time, worked, type Stretch } from "../sessions";
import { Arrival, State } from "./myWorkParts";

const minuteOf = (at: string) => Math.floor((Date.parse(at) + 36e5) / 6e4) % 1440; // since midnight in Nigeria
const span = (each: Stretch) => each.to || !each.by ? `${time(each.from)} to ${each.to ? time(each.to) : "now"}` : `From ${time(each.from)}`;
// The working day as a bar, from 8 to 6 or wider when someone worked outside that: burgundy while clocked in.
export function DayBar({ sessions, now, className }: { sessions: Stretch[]; now: number; className?: string }) {
  if (!sessions.length) return null;
  const parts = sessions.map((each) => { const from = minuteOf(each.from); return { from, to: from + ((each.to ? Date.parse(each.to) : each.by ? Date.parse(each.from) : now) - Date.parse(each.from)) / 6e4 }; });
  const start = Math.min(480, Math.floor(parts[0].from / 60) * 60), end = Math.max(1080, Math.ceil(Math.max(...parts.map((each) => each.to)) / 60) * 60), at = (minutes: number) => `${(minutes - start) / (end - start) * 100}%`;
  return <div className={className}>
    <div role="img" aria-label={sessions.map(span).join(", ")} className="relative h-3 overflow-hidden rounded-full bg-primary/10">{parts.map((each) => <span key={each.from} className="absolute inset-y-0 rounded-sm bg-primary" style={{ left: at(each.from), width: `max(3px, calc(${at(each.to)} - ${at(each.from)}))` }} />)}</div>
    <div aria-hidden className="relative mt-1.5 h-4 text-xs tabular-nums text-text-muted">{[180, 360, 540, 720, 900, 1080, 1260].filter((mark) => mark > start + 30 && mark < end - 30).map((mark) => <span key={mark} className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: at(mark) }}>{dayTime("00:00", mark).replace(":00", "")}</span>)}</div>
  </div>;
}

export const Sessions = ({ sessions }: { sessions: Stretch[] }) => <ol className="divide-y text-sm">{sessions.map((each) => <li key={each.from} className="grid grid-cols-[1fr_auto] gap-x-3 py-2.5 first:pt-0 last:pb-0">
  <span className="tabular-nums">{span(each)}</span><span className="text-right font-medium tabular-nums">{each.to && length((Date.parse(each.to) - Date.parse(each.from)) / 1000)}</span>
  <span className="text-text-muted">{each.by ? endedBy[each.by] || "No clock-out" : "Clocked in"}</span>
</li>)}</ol>;

type Place = { number: number; latitude: number; longitude: number; address: string | null };
type Stop = { kind: "place" | "gap" | "unavailable"; from: string; to: string; place?: number; points?: number; accuracy?: number | null; during?: string };
type TrailData = { places: Place[]; stops: Stop[]; kept_days: number; expired: boolean };
const moment: Record<string, string> = { clock_in: "at clock-in", clock_out: "at clock-out", still: "when starting a new interval" };

// Where a day was worked. Points taken in one place are one row; its number is the one on the map.
export function Trail({ path }: { path: string }) {
  const trail = useRemoteData<TrailData>(`${path}/trail`);
  if (trail.error) return <LoadError message={trail.error} onRetry={trail.reload} />;
  if (!trail.data) return <p className="text-sm text-text-muted">Loading…</p>;
  const { places, stops, kept_days, expired } = trail.data;
  if (!stops.length) return <p className="text-sm text-text-muted">{expired ? `Locations are deleted after ${kept_days} days.` : "No location was recorded."}</p>;
  return <div className={cn("grid gap-5", places.length > 0 && "md:grid-cols-2")}>
    <ol className="text-sm">{stops.map((stop, i) => {
      const place = stop.kind === "place" ? places.find((each) => each.number === stop.place) : undefined, when = stop.from === stop.to ? time(stop.from) : `${time(stop.from)} to ${time(stop.to)}`;
      return place ? <li key={i} className="flex gap-3 py-2.5 first:pt-0"><span aria-hidden className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-white">{place.number}</span>
        <div className="min-w-0"><p className="font-medium"><span className="sr-only">Place {place.number}: </span>{place.address || `${place.latitude.toFixed(5)}, ${place.longitude.toFixed(5)}`}</p><p className="tabular-nums text-text-muted">{when}</p>
          <p className="text-text-muted">{count(stop.points || 1, "point")}{stop.accuracy ? `, within ${Math.max(1, Math.round(stop.accuracy))} m` : ""}</p>
          <a className="mt-0.5 inline-flex items-center gap-1.5 rounded-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" href={`https://www.google.com/maps/search/?api=1&query=${place.latitude},${place.longitude}`} target="_blank" rel="noreferrer">Open in map<ExternalLink className="h-3.5 w-3.5" aria-hidden /></a></div></li>
        : <li key={i} className="ml-3 border-l border-dashed border-slate-300 py-2 pl-6 text-text-muted"><span className="block tabular-nums">{when}</span>{stop.kind === "gap" ? "Nothing recorded. The app was closed or had no location." : `Location unavailable ${moment[stop.during || ""] || ""}`}</li>; })}</ol>
    {places.length > 0 && <DayMap path={path} places={places.length} />}
  </div>;
}

// A picture of the day's places, drawn once when the day is opened.
function DayMap({ path, places }: { path: string; places: number }) {
  const [image, setImage] = useState<{ url?: string; failed?: boolean }>({}), [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true, url = ""; setImage({});
    api.api.get(`/${path}/map`, { responseType: "blob" }).then((blob: unknown) => { if (current) { url = URL.createObjectURL(blob as Blob); setImage({ url }); } }).catch(() => { if (current) setImage({ failed: true }); });
    return () => { current = false; if (url) URL.revokeObjectURL(url); };
  }, [path, attempt]);
  if (image.failed) return <div className="self-start"><LoadError message="The map couldn't be loaded." onRetry={() => setAttempt((value) => value + 1)} /></div>;
  return <div aria-busy={!image.url} className="aspect-[8/5] w-full self-start overflow-hidden rounded-lg border bg-muted">{image.url && <img src={image.url} alt={`Map of the day with ${count(places, "place")}, numbered as in the list`} className="h-full w-full object-cover" />}</div>;
}

// What opens under a day: its bar, sessions and summary, and for Interval check-in days where it was worked.
export function DayDetail({ entry, path, own = false }: { entry: Entry; path: string; own?: boolean }) {
  const sessions = sessionsOf(entry), now = Date.now();
  return <div className="space-y-6 bg-muted/40 px-5 py-5 text-left md:px-6">
    <DayBar sessions={sessions} now={now} className="max-w-3xl" />
    <div className="grid gap-6 xl:grid-cols-[16rem_minmax(0,1fr)]">
      <div className="space-y-5">{sessions.length > 0 ? <section><h3 className="mb-2 text-sm font-semibold">{entry.sessions ? "Sessions" : "Time"}, {length(worked(entry, now))}</h3><Sessions sessions={sessions} /></section> : <p className="text-sm">{entry.status === "Absent" ? "There was no clock-out, so this day counts as absent." : "This day was cancelled."}</p>}
        <section><h3 className="mb-1 text-sm font-semibold">Work summary</h3><p className="whitespace-pre-line text-sm text-text-muted">{entry.workLog || "No summary"}</p></section></div>
      {entry.sessions && <section className="min-w-0"><h3 className="mb-2 text-sm font-semibold">{own ? "Where you were" : "Where they were"}</h3><Trail path={path} /></section>}
    </div>
  </div>;
}

const WIDE = "(min-width: 1280px)";
// Only one of the two layouts is drawn, so an opened day asks for its trail and map once.
const useWide = () => useSyncExternalStore((changed) => { const media = window.matchMedia?.(WIDE); media?.addEventListener("change", changed); return () => media?.removeEventListener("change", changed); }, () => window.matchMedia?.(WIDE).matches ?? true);

// A month's days, newest first, each opening to its detail: a table from xl, one block per day below that.
// `arrival` replaces the plain mark where an admin can correct it.
export function DayRecords({ entries, interval, path, own, arrival = (entry) => entry.punctuality && <Arrival mark={entry.punctuality} /> }: { entries: Entry[]; interval: boolean; path: (entry: Entry) => string; own?: boolean; arrival?: (entry: Entry) => ReactNode }) {
  const wide = useWide(), [open, setOpen] = useState<string | null>(null), now = Date.now();
  const rows = entries.map((entry) => { const sessions = sessionsOf(entry), last = lastOf(sessions); return { entry, sessions, date: `${weekday(entry.date)} ${shortDate(entry.date)}`, first: entry.clockInAt ? time(entry.clockInAt) : "–", last: last?.to ? time(last.to) : "–", total: sessions.length ? length(worked(entry, now)) : "–", automatic: entry.clockOutSource === "automatic" && !entry.sessions }; });
  const toggle = (entry: Entry, date: string) => <Button size="icon" variant="ghost" aria-expanded={open === entry.id} aria-label={`${open === entry.id ? "Close" : "Open"} ${date}`} onClick={() => setOpen(open === entry.id ? null : entry.id)}><ChevronDown className={cn("h-4 w-4 transition-transform motion-reduce:transition-none", open === entry.id && "rotate-180")} aria-hidden /></Button>;
  const detail = (entry: Entry) => <DayDetail entry={entry} path={path(entry)} own={own} />, automatic = <Badge variant="outline" className="font-medium text-text-muted">Automatic</Badge>;
  const columns = ["Date", "First in", "Last out", "Total time", ...(interval ? ["Sessions"] : []), "Arrival", "Status"];
  return wide ? <table className="w-full text-left text-sm"><thead><tr className="border-b text-text-muted">{columns.map((name) => <th key={name} scope="col" className="whitespace-nowrap px-4 py-3 font-medium first:pl-6">{name}</th>)}<th className="pr-6"><span className="sr-only">Details</span></th></tr></thead>
    <tbody>{rows.map(({ entry, sessions, date, first, last, total, automatic: byItself }) => <Fragment key={entry.id}><tr className="border-b tabular-nums last:border-b-0">
      <th scope="row" className="whitespace-nowrap py-2.5 pl-6 pr-4 font-medium">{date}</th><td className="px-4">{first}</td><td className="px-4"><div className="flex items-center gap-2">{last}{byItself && automatic}</div></td><td className="px-4 font-medium">{total}</td>{interval && <td className="px-4">{sessions.length || "–"}</td>}<td className="px-4">{arrival(entry) || "–"}</td><td className="px-4"><State>{entry.status}</State></td><td className="pr-6 text-right">{toggle(entry, date)}</td>
    </tr>{open === entry.id && <tr className="border-b last:border-b-0"><td colSpan={columns.length + 1} className="p-0">{detail(entry)}</td></tr>}</Fragment>)}</tbody></table>
    : <ul className="divide-y text-sm">{rows.map(({ entry, sessions, date, first, last, total, automatic: byItself }) => <li key={entry.id}><div className="flex items-center gap-3 px-5 py-3 md:px-6"><div className="min-w-0 flex-1 tabular-nums"><p className="font-medium">{date}, {total}</p><div className="flex flex-wrap items-center gap-x-2 text-text-muted">{last === "–" ? `Clocked in at ${first}` : `${first} to ${last}`}{interval && sessions.length > 0 && `, ${count(sessions.length, "session")}`}{byItself && automatic}</div><div className="mt-2 flex flex-wrap items-center gap-2"><State>{entry.status}</State>{arrival(entry)}</div></div>{toggle(entry, date)}</div>{open === entry.id && detail(entry)}</li>)}</ul>;
}
