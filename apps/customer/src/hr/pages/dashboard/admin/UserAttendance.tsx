import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useToast } from "@stechad/ui/hooks/use-toast";
import apiService from "@stechad/platform-client/apiService";
import { getErrorMessage } from "@stechad/platform-client/errors";
import { useAuthContext } from "../../../../hooks/useAuthContext";
import { useRemoteData } from "../../../../hooks/useRemoteData";
import RecordPagination, { type Pagination } from "../../../../components/RecordPagination";
import ServerDataState from "../../../../components/ServerDataState";
import { Card, CardContent, CardHeader, CardTitle } from "@stechad/ui/card";
import { Input } from "@stechad/ui/input";
import { Label } from "@stechad/ui/label";
import { arrivalName, range } from "../staff/myWork";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@stechad/ui/table";
type AttendanceData = { user?: { user_id: string; first_name?: string; last_name?: string; email: string; deleted_at?: string }; entries: { attendance_id: string; work_date: string; clock_in: string; clock_out?: string; clock_out_source?: string; status: string; punctuality?: string | null; work_log?: string }[]; pagination: Pagination; summary: { totalEntries: number; workedHours: number } };
const marks = ["early", "on_time", "late"];
const lagosTime = (at: string) => new Date(at).toLocaleString(undefined, { timeZone: "Africa/Lagos" }); // the clock the arrival is marked by
export default function UserAttendance() {
  const { toast } = useToast(), { user } = useAuthContext(), [saving, setSaving] = useState("");
  const { id } = useParams(); const [page, setPage] = useState(1); const [filters, setFilters] = useState({ start_date: "", end_date: "", status: "", punctuality: "", source: "" });
  const remote = useRemoteData<AttendanceData>(`admin/users/${id}/attendance`, { page, ...filters });
  const change = (key: string, value: string) => { setFilters((previous) => ({ ...previous, [key]: value })); setPage(1); };
  const person = remote.data?.user;
  // The clock-in time stays as it was recorded; only the mark is corrected, and the audit log keeps both.
  const correct = async (entry: string, punctuality: string) => {
    setSaving(entry);
    try { await apiService.patch(`admin/users/${id}/attendance`, entry, { punctuality }); toast({ title: `Marked ${arrivalName(punctuality).toLowerCase()}`, description: "The change is in the audit log." }); await remote.refresh(); }
    catch (cause) { toast({ title: "Could not change the arrival", description: getErrorMessage(cause), variant: "destructive" }); }
    finally { setSaving(""); }
  };
  return <div className="space-y-6 p-4 md:p-8"><Link to="/admin/users" className="text-sm text-primary underline">Back to users</Link><div><h1 className="text-2xl font-bold text-primary">Attendance history</h1><p className="text-sm text-muted-foreground">{[person?.first_name, person?.last_name].filter(Boolean).join(" ") || person?.email}{person?.deleted_at ? " · Deleted account" : ""}</p></div><Card><CardHeader><CardTitle>Attendance records</CardTitle></CardHeader><CardContent>
    <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">{([['start_date', 'From'], ['end_date', 'To']] as const).map(([key, label]) => <div key={key}><Label htmlFor={key}>{label}</Label><Input id={key} type="date" value={filters[key]} onChange={(event) => change(key, event.target.value)} /></div>)}<div><Label htmlFor="attendance-status">Status</Label><select id="attendance-status" className="w-full p-2 text-sm" value={filters.status} onChange={(event) => change("status", event.target.value)}><option value="">All statuses</option>{["present", "completed", "absent", "cancelled"].map((value) => <option key={value}>{value}</option>)}</select></div><div><Label htmlFor="arrival">Arrival</Label><select id="arrival" className="w-full p-2 text-sm" value={filters.punctuality} onChange={(event) => change("punctuality", event.target.value)}><option value="">All arrivals</option>{marks.map((value) => <option key={value} value={value}>{arrivalName(value)}</option>)}</select></div><div><Label htmlFor="clock-out-source">Clock-out source</Label><select id="clock-out-source" className="w-full p-2 text-sm" value={filters.source} onChange={(event) => change("source", event.target.value)}><option value="">All sources</option><option value="manual">Manual</option><option value="automatic">Automatic</option></select></div></div>
    {remote.loading || remote.error ? <ServerDataState title="Attendance history" error={remote.error} onRetry={remote.reload} /> : <><p className="mb-4 text-sm text-muted-foreground">{remote.data?.summary.totalEntries || 0} matching records · {remote.data?.summary.workedHours.toFixed(2) || "0"} completed hours. Empty dates default to the current month.</p><Table><TableHeader><TableRow>{["Date", "Clock in", "Clock out", "Duration", "Source", "Status", "Arrival", "Work summary"].map((label) => <TableHead key={label}>{label}</TableHead>)}</TableRow></TableHeader><TableBody>{remote.data?.entries.map((entry) => <TableRow key={entry.attendance_id}><TableCell>{entry.work_date}</TableCell><TableCell>{lagosTime(entry.clock_in)}</TableCell><TableCell>{entry.clock_out ? lagosTime(entry.clock_out) : "—"}</TableCell><TableCell>{entry.clock_out ? `${((Date.parse(entry.clock_out) - Date.parse(entry.clock_in)) / 3600000).toFixed(2)} h` : "—"}</TableCell><TableCell>{entry.clock_out_source || "—"}</TableCell><TableCell className="capitalize">{entry.status}</TableCell><TableCell>{!entry.punctuality ? "—" : person?.user_id === user?.user_id ? arrivalName(entry.punctuality) : <select aria-label={`Arrival on ${range(entry.work_date, entry.work_date)}`} className="p-1.5 text-sm" disabled={saving === entry.attendance_id} value={entry.punctuality} onChange={(event) => void correct(entry.attendance_id, event.target.value)}>{marks.map((value) => <option key={value} value={value}>{arrivalName(value)}</option>)}</select>}</TableCell><TableCell className="min-w-48 whitespace-pre-wrap">{entry.work_log || "—"}</TableCell></TableRow>)}{!remote.data?.entries.length && <TableRow><TableCell colSpan={8} className="py-10 text-center text-muted-foreground">No attendance records match these filters.</TableCell></TableRow>}</TableBody></Table><RecordPagination page={page} onChange={setPage} pagination={remote.data?.pagination} /></>}
  </CardContent></Card></div>;
}
