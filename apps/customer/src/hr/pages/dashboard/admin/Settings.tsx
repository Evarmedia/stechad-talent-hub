import AccountSettings from "../../../../pages/AccountSettings";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@stechad/ui/tabs";
import { useSearchParams } from "react-router-dom";
import { useCallback, useEffect, useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@stechad/ui/card";
import { Input } from "@stechad/ui/input";
import { Button } from "@stechad/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@stechad/ui/dialog";
import ServerDataState from "../../../../components/ServerDataState";
import { useServerState } from "../../../../hooks/useServerState";
import { useToast } from "@stechad/ui/hooks/use-toast";
import { getErrorMessage } from "@stechad/platform-client/errors";
import { clockTime } from "../staff/myWork";
import AttendanceType from "./AttendanceType";
import apiService from "@stechad/platform-client/apiService";

const SystemSettings = () => {
  const { toast } = useToast();
  const { loading, error, start, resolve, reject } = useServerState();
  const [prefix, setPrefix] = useState("");
  const [savedPrefix, setSavedPrefix] = useState("");
  const [workday, setWorkday] = useState({ start: "09:00", minutes: 15 });
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const load = useCallback(async () => {
    start();
    try {
      const response = await apiService.get("admin/settings");
      const value = response.data.EMPLOYEE_ID_PREFIX;
      setPrefix(value);
      setSavedPrefix(value);
      setWorkday({ start: response.data.WORK_START_TIME || "09:00", minutes: response.data.LATE_AFTER_MINUTES ?? 15 });
      resolve();
    } catch (cause) { reject(cause); }
  }, [start, resolve, reject]);
  useEffect(() => { void load(); }, [load]);
  const save = async () => {
    setSaving(true);
    try {
      await apiService.putNoId("admin/settings", { settings: { EMPLOYEE_ID_PREFIX: prefix } });
      setSavedPrefix(prefix);
      setConfirming(false);
      toast({ title: "Employee ID prefix updated" });
    } catch (cause) {
      toast({ title: "Could not save settings", description: getErrorMessage(cause), variant: "destructive" });
    } finally { setSaving(false); }
  };
  if (loading || error) return <ServerDataState title="System settings" error={error} onRetry={() => void load()} />;
  return <div className="space-y-6">
    <AttendanceType start={workday.start} />
    <WorkingDay saved={workday} onSaved={setWorkday} />
    <Card><CardHeader><CardTitle>System settings</CardTitle></CardHeader><CardContent>
      <form onSubmit={event => { event.preventDefault(); setConfirming(true); }} className="space-y-4">
        <div className="space-y-2">
          <label htmlFor="employee-id-prefix" className="font-semibold text-primary">Employee ID prefix</label>
          <Input id="employee-id-prefix" required pattern="[A-Z][A-Z0-9]{0,9}" maxLength={10} value={prefix} onChange={event => setPrefix(event.target.value.toUpperCase())} disabled={saving} aria-describedby="prefix-help" />
          <p id="prefix-help" className="text-sm text-muted-foreground">1–10 uppercase letters or digits, starting with a letter. New IDs will look like {prefix || "STE"}0748. Existing IDs and reserved invitations keep their IDs.</p>
        </div>
        <Button disabled={saving || prefix === savedPrefix}>Save changes</Button>
      </form>
    </CardContent></Card>
    <Dialog open={confirming} onOpenChange={open => !saving && setConfirming(open)}>
      <DialogContent><DialogHeader><DialogTitle>Change employee ID prefix?</DialogTitle><DialogDescription>New employee IDs will use {prefix}. Existing employee IDs will stay the same.</DialogDescription></DialogHeader>
        <DialogFooter><Button variant="outline" disabled={saving} onClick={() => setConfirming(false)}>Cancel</Button><Button disabled={saving} onClick={() => void save()}>{saving ? "Saving…" : "Confirm change"}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  </div>;
};
// When work starts, and how long after that still counts as on time. Clock-ins are marked against it from then on.
function WorkingDay({ saved, onSaved }: { saved: { start: string; minutes: number }; onSaved: (value: { start: string; minutes: number }) => void }) {
  const { toast } = useToast();
  const [start, setStart] = useState(saved.start), [minutes, setMinutes] = useState(String(saved.minutes)), [saving, setSaving] = useState(false);
  const allowed = Number(minutes), valid = Boolean(start) && /^\d{1,3}$/.test(minutes) && allowed <= 120;
  const save = async () => {
    setSaving(true);
    try {
      await apiService.putNoId("admin/settings", { settings: { WORK_START_TIME: start, LATE_AFTER_MINUTES: allowed } });
      onSaved({ start, minutes: allowed }); toast({ title: "Working day updated" });
    } catch (cause) { toast({ title: "Could not save settings", description: getErrorMessage(cause), variant: "destructive" }); }
    finally { setSaving(false); }
  };
  return <Card><CardHeader><CardTitle>Working day</CardTitle></CardHeader><CardContent>
    <form onSubmit={event => { event.preventDefault(); if (valid) void save(); }} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2"><label htmlFor="work-start" className="font-semibold text-primary">Work starts at</label><Input id="work-start" type="time" required value={start} onChange={event => setStart(event.target.value)} disabled={saving} aria-describedby="working-day-help" /></div>
        <div className="space-y-2"><label htmlFor="late-after" className="font-semibold text-primary">Minutes allowed after that</label><Input id="late-after" type="number" required min={0} max={120} step={1} value={minutes} onChange={event => setMinutes(event.target.value)} disabled={saving} aria-describedby="working-day-help" /></div>
      </div>
      <p id="working-day-help" className="text-sm text-text-muted">{valid ? `Clocking in before ${clockTime(start, -15)} is early, up to ${clockTime(start, allowed)} is on time, and after that is late. Times are Nigerian time. ` : "Enter a start time, and 0 to 120 minutes. "}Weekends and holidays aren't marked. A change applies to new clock-ins; past days keep their mark.</p>
      <Button disabled={saving || !valid || (start === saved.start && allowed === saved.minutes)}>{saving ? "Saving…" : "Save working day"}</Button>
    </form>
  </CardContent></Card>;
}
export default function AdminSettings() {
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "system" ? "system" : "account";
  return <div className="mx-auto max-w-3xl space-y-6 p-4 md:p-8"><div><h1 className="text-2xl font-bold text-primary">Settings</h1><p className="mt-1 text-sm text-muted-foreground">Manage your account and system preferences.</p></div><Tabs value={tab} onValueChange={(value) => setParams({ tab: value }, { replace: true })}><TabsList><TabsTrigger value="account">Account</TabsTrigger><TabsTrigger value="system">System</TabsTrigger></TabsList><TabsContent value="account"><AccountSettings embedded /></TabsContent><TabsContent value="system"><SystemSettings /></TabsContent></Tabs></div>;
}
