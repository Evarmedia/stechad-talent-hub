import { useState } from "react";
import { Button } from "@stechad/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@stechad/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@stechad/ui/dialog";
import { Input } from "@stechad/ui/input";
import { useToast } from "@stechad/ui/hooks/use-toast";
import { cn } from "@stechad/ui/lib/utils";
import apiService from "@stechad/platform-client/apiService";
import { getErrorMessage } from "@stechad/platform-client/errors";
import ServerDataState from "../../../../components/ServerDataState";
import { useRemoteData } from "../../../../hooks/useRemoteData";
import { addDays, useOrganizationName } from "../staff/myWork";
import { dayTime, intervalName } from "../staff/sessions";

type Plan = { type: "standard" | "interval"; interval_minutes: number; work_end: string };
type Plans = { today: string; current: Plan; next: (Plan & { from: string }) | null };
const types = [["standard", "Standard", "People clock in once and clock out once, with a work summary."], ["interval", "Interval check-in", "People confirm they are working at set intervals. Their location is recorded while they are clocked in with the app open."]] as const;
const nameOf = (type: string) => types.find(([key]) => key === type)![1];
const dayName = (date: string) => new Date(date).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
const same = (a: Plan, b: Plan) => a.type === b.type && (a.type === "standard" || (a.interval_minutes === b.interval_minutes && a.work_end === b.work_end));

export default function AttendanceType({ start }: { start: string }) {
  const plans = useRemoteData<Plans>("admin/attendance-type");
  if (!plans.data) return <ServerDataState title="Attendance type" error={plans.error} onRetry={plans.reload} />;
  const planned = plans.data.next || plans.data.current;
  return <Chooser key={JSON.stringify(planned)} plans={plans.data} start={start} refresh={plans.refresh} />;
}

// How the organization records attendance. Every change begins the next day, and can be called off until then.
function Chooser({ plans: { today, current, next }, start, refresh }: { plans: Plans; start: string; refresh: () => Promise<void> }) {
  const { toast } = useToast(), organization = useOrganizationName(), planned: Plan = next || current;
  const [choice, setChoice] = useState<Plan>({ type: planned.type, interval_minutes: planned.interval_minutes, work_end: planned.work_end }), [asking, setAsking] = useState(false), [saving, setSaving] = useState(false);
  const interval = choice.type === "interval", minutes = (time: string) => +time.slice(0, 2) * 60 + +time.slice(3), valid = !interval || (Boolean(choice.work_end) && choice.work_end > start);
  const tomorrow = dayName(addDays(today, 1)), callsOff = Boolean(next) && same(choice, current), end = choice.work_end && dayTime(choice.work_end), first = dayTime(start, choice.interval_minutes);
  const send = async (request: () => Promise<unknown>, title: string) => {
    setSaving(true);
    try { await request(); toast({ title }); setAsking(false); await refresh(); }
    catch (cause) { toast({ title: "Could not save the attendance type", description: getErrorMessage(cause), variant: "destructive" }); }
    finally { setSaving(false); }
  };
  const cancel = () => void send(() => apiService.deleteCollection("admin/attendance-type"), "The change was called off");
  return <Card><CardHeader><CardTitle>Attendance type</CardTitle></CardHeader><CardContent className="space-y-5">
    {next && <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-600/40 bg-amber-50 p-4 text-sm"><p><span className="font-medium">{next.type === current.type ? "The new times start" : `${nameOf(next.type)} starts`} {next.from === addDays(today, 1) ? "tomorrow, " : "on "}{dayName(next.from)}.</span> {next.type === current.type ? `Until then people check in every ${intervalName(current.interval_minutes)} and work ends at ${dayTime(current.work_end)}.` : `${nameOf(current.type)} applies until then.`}</p><Button size="sm" variant="outline" disabled={saving} onClick={cancel}>Cancel the change</Button></div>}
    <fieldset className="grid gap-3 sm:grid-cols-2" disabled={saving}><legend className="sr-only">Attendance type</legend>{types.map(([key, title, text]) => <label key={key} className={cn("flex cursor-pointer gap-3 rounded-lg border p-4 transition-colors hover:border-primary/40 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring", choice.type === key && "border-primary bg-primary-light/50 ring-1 ring-primary")}>
      <input type="radio" name="attendance-type" className="mt-1 h-4 w-4 shrink-0 accent-[#8B0000]" checked={choice.type === key} onChange={() => setChoice({ ...choice, type: key })} /><span><span className="block font-semibold">{title}{current.type === key && <span className="ml-2 text-xs font-medium text-text-muted">In use</span>}</span><span className="mt-1 block text-sm text-text-muted">{text}</span></span></label>)}</fieldset>
    {interval && <div className="space-y-4"><div className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-2"><label htmlFor="interval" className="font-semibold text-primary">Check in every</label><select id="interval" disabled={saving} aria-describedby="interval-help" className="h-10 w-full rounded-md border border-input bg-white px-3 text-sm" value={choice.interval_minutes} onChange={(event) => setChoice({ ...choice, interval_minutes: +event.target.value })}>{Array.from({ length: 15 }, (_, i) => 60 + i * 30).map((value) => <option key={value} value={value}>{intervalName(value)}</option>)}</select></div>
      <div className="space-y-2"><label htmlFor="work-end" className="font-semibold text-primary">Work ends at</label><Input id="work-end" type="time" required disabled={saving} aria-describedby="interval-help" value={choice.work_end} onChange={(event) => setChoice({ ...choice, work_end: event.target.value })} /></div></div>
      <p id="interval-help" className="text-sm text-text-muted">{!valid ? `Work must end after it starts at ${dayTime(start)}.` : minutes(start) + choice.interval_minutes < minutes(choice.work_end) ? `Someone who clocks in at ${dayTime(start)} is asked from ${dayTime(start, choice.interval_minutes - 10)} if they are still working. Without an answer they are clocked out at ${first}, and their time continues when they clock back in. Everyone is clocked out at ${end} until the next day.` : `Someone who clocks in at ${dayTime(start)} is clocked out at ${end}, when the day ends. The interval is as long as the day or longer, so nobody is asked before then.`}</p></div>}
    <Button disabled={saving || !valid || same(choice, planned)} onClick={() => callsOff ? cancel() : setAsking(true)}>Save attendance type</Button>
    <Dialog open={asking} onOpenChange={(open) => !saving && setAsking(open)}><DialogContent><DialogHeader><DialogTitle>{choice.type === current.type ? "Change the check-in times?" : `Switch to ${nameOf(choice.type)}?`}</DialogTitle><DialogDescription>It starts tomorrow, {tomorrow}, for everyone in {organization}. Past records stay as they are.</DialogDescription></DialogHeader>
      <ul className="list-disc space-y-2 pl-5 text-sm">{(interval ? [`People check in every ${intervalName(choice.interval_minutes)}, and the day ends at ${end}.`, "They must share their location to clock in. Each person is asked to agree first.", "Location is recorded only while the app is open. A phone that is locked, or an app that is closed, records nothing.", "Everyone gets a notice today."] : ["People clock in and out once a day again.", "Locations already recorded are deleted after 90 days.", "Everyone gets a notice today."]).map((line) => <li key={line}>{line}</li>)}</ul>
      <DialogFooter className="gap-2 sm:gap-0"><Button variant="outline" disabled={saving} onClick={() => setAsking(false)}>Cancel</Button><Button disabled={saving} onClick={() => void send(() => apiService.putNoId("admin/attendance-type", choice), `${nameOf(choice.type)} starts tomorrow`)}>{saving ? "Saving…" : "Start tomorrow"}</Button></DialogFooter></DialogContent></Dialog>
  </CardContent></Card>;
}
