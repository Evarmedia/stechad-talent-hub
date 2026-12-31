import { useState } from "react";
import { Link } from "react-router-dom";
import { Loader2, MapPin } from "lucide-react";
import { Badge } from "@stechad/ui/badge";
import { Button } from "@stechad/ui/button";
import { cn } from "@stechad/ui/lib/utils";
import { useAuthContext } from "../../../../../hooks/useAuthContext";
import WorkSummaryBox from "../../../../components/WorkSummaryBox";
import { personalBasePath, settingsPath } from "../../../../lib/permissions";
import { arrivalName, type Clock } from "../myWork";

const look = (status: string) => /reject|absent/i.test(status) ? "border-destructive/50 text-red-700" : /approved|verified|paid/i.test(status) ? "border-emerald-600/40 text-emerald-700" : /pending|late/i.test(status) ? "border-amber-600/40 text-amber-700" : "text-text-muted";
export const State = ({ children }: { children: string }) => <Badge variant="outline" className={cn("whitespace-nowrap font-medium", look(children))}>{children === "Pending" ? "Waiting" : children.replace(" Verified", " verified")}</Badge>;
// Early, On time or Late, beside the status. Weekends, holidays and cancelled days have none.
export const Arrival = ({ mark }: { mark: string | null | undefined }) => arrivalName(mark) ? <State>{arrivalName(mark)}</State> : null;

// Location is switched on and off with the person's other details: on the profile page, or in Settings for roles whose profile has no switch.
export function Place({ className }: { className?: string }) {
  const { user } = useAuthContext(), shared = user?.location_sharing_enabled, country = user?.browser_location_country;
  return <p className={cn("flex items-center gap-1.5 text-sm text-text-muted", className)}>
    <MapPin className="h-4 w-4 shrink-0" aria-hidden />
    <span>{shared ? `Location shared${country ? `: ${country}` : ""}` : "Location is off"}. <Link to={personalBasePath(user) === "/dashboard/staff" ? "/dashboard/staff/profile" : settingsPath(user)} aria-label="Change location sharing" className="rounded-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Change</Link></span>
  </p>;
}

export const Busy = () => <Loader2 className="animate-spin" aria-hidden />;
export const ClockIn = ({ clock, className }: { clock: Clock; className?: string }) => <Button disabled={clock.busy} className={cn("bg-primary text-white hover:bg-primary/90", className)} onClick={() => void clock.clockIn()}>{clock.busy && <Busy />}Clock in</Button>;
// Clocking out needs the day's summary, so the button waits for it. Under Interval check-in the box starts with the summary
// already saved today, and `draft` keeps what is being written when the session ends by itself. `ended`: only the text is sent.
export type Draft = [string | null, (text: string | null) => void];
export function ClockOut({ clock, saved = "", draft, placeholder = "Needed before you clock out", quiet = false, ended = false }: { clock: Clock; saved?: string; draft?: Draft; placeholder?: string; quiet?: boolean; ended?: boolean }) {
  const own = useState<string | null>(null), [written, setWritten] = draft || own, text = written ?? saved;
  return <form className="space-y-2" onSubmit={async (event) => { event.preventDefault(); if (text.trim() && await (ended ? clock.saveSummary : clock.clockOut)(text)) setWritten(null); }}>
    <label className="block text-sm font-medium" htmlFor="work-summary">What did you complete today?</label>
    {/* Two lines high until the text needs more; browsers without field-sizing keep two lines and the drag handle. */}
    <WorkSummaryBox id="work-summary" rows={2} className="max-h-60 min-h-[60px] [field-sizing:content]" value={text} disabled={clock.busy} onChange={setWritten} placeholder={placeholder}
      action={<Button type="submit" variant={quiet ? "outline" : "default"} disabled={clock.busy || !text.trim() || (ended && text === saved)} className={quiet ? "" : "bg-primary text-white hover:bg-primary/90"}>{clock.busy && <Busy />}{ended ? "Save summary" : "Clock out"}</Button>} />
  </form>;
}
