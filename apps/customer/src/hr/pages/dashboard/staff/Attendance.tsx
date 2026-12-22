import ServerDataState from "../../../../components/ServerDataState";
import { onWorkforceChange } from "../../../lib/workforceChanged";
import { useServerState } from "../../../../hooks/useServerState";
import AttendanceTimer from "../../../components/AttendanceTimer";
import { Badge } from "@stechad/ui/badge";
import { Button } from "@stechad/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@stechad/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@stechad/ui/table";
import { Textarea } from "@stechad/ui/textarea";
import { useToast } from "@stechad/ui/hooks/use-toast";
import { getErrorMessage } from "@stechad/platform-client/errors";
import apiService from "@stechad/platform-client/apiService";
import { CalendarDays, CheckCircle2, Clock3 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

type AttendanceEntry = {
  id: string;
  date: string;
  clockIn?: string;
  clockOut?: string;
  workedDuration?: string;
  workLog?: string;
  isOpen?: boolean;
  status: string;
  clockOutSource?: string;
};

type AttendanceSummary = {
  currentStatus?: string;
  attendanceRate?: number;
  daysLogged?: number;
  expectedDays?: number;
  today?: { isOpen?: boolean; clockInAt?: string; status?: string } | null;
};

const StaffAttendancePage = () => {
  const { toast } = useToast();
  const loadVersion = useRef(0);
  const { loading: dataLoading, error: dataError, start, resolve, reject } = useServerState();
  const [attendance, setAttendance] = useState<AttendanceEntry[]>([]);
  const [summary, setSummary] = useState<AttendanceSummary>({});
  const [workLog, setWorkLog] = useState("");
  const [busy, setBusy] = useState(false);

  const loadAttendance = useCallback(async () => {
    start();
    const version = ++loadVersion.current;
    try {
      const response = await apiService.get("staff/attendance");
      const payload = response?.data || response;
      if (version !== loadVersion.current) return;
      setAttendance(payload.entries || []);
      setSummary(payload.summary || {});
      resolve();
    } catch (error) {
      if (version !== loadVersion.current) return;
      reject(error);
      toast({
        title: "Could not load attendance",
        description: getErrorMessage(error),
        variant: "destructive",
      });
    }
  }, [toast, start, resolve, reject]);
  useEffect(() => {
    loadAttendance();
    const interval = window.setInterval(loadAttendance, 60_000);
    const stop = onWorkforceChange(loadAttendance);

    return () => { window.clearInterval(interval); stop(); };
  }, [loadAttendance]);

  const submitClock = async (clockOut: boolean) => {
    if (clockOut && !workLog.trim())
      return toast({ title: "Daily summary required", variant: "destructive" });
    setBusy(true);
    try {
      await apiService.post(
        clockOut ? "staff/attendance/clock-out" : "staff/attendance/clock-in",
        clockOut ? { work_log: workLog } : {},
      );
      toast({ title: clockOut ? "Clocked out" : "Clocked in" });
      setWorkLog("");
      start(true);
      await loadAttendance();
    } catch (error) {
      toast({
        title: "Attendance action failed",
        description: getErrorMessage(error),
        variant: "destructive",
      });
    } finally {
      setBusy(false);
    }
  };

  if (dataLoading || dataError) return <ServerDataState title="Attendance" error={dataError} onRetry={() => void loadAttendance()} />;

  return (
    <div className='p-4 md:p-8 space-y-6'>
      <div>
        <p className='text-xs uppercase tracking-[0.2em] text-primary/80'>
          STECHAD People
        </p>
        <h1 className='text-2xl font-bold text-primary'>Attendance</h1>
      </div>
      <div className='grid grid-cols-1 md:grid-cols-3 gap-4'>
        <Card>
          <CardContent className='p-5 flex items-center justify-between'>
            <div>
              <p className='text-xs uppercase text-muted-foreground'>
                Current status
              </p>
              <p className='text-2xl font-bold text-primary mt-2'>
                {summary.currentStatus || "Not clocked in"}
              </p>
            </div>
            <CheckCircle2 className='w-6 h-6 text-emerald-700' />
          </CardContent>
        </Card>
        <Card>
          <CardContent className='p-5 flex items-center justify-between'>
            <div>
              <p className='text-xs uppercase text-muted-foreground'>
                This month
              </p>
              <p className='text-2xl font-bold text-primary mt-2'>
                {summary.attendanceRate || 0}%
              </p>
            </div>
            <Clock3 className='w-6 h-6 text-primary' />
          </CardContent>
        </Card>
        <Card>
          <CardContent className='p-5 flex items-center justify-between'>
            <div>
              <p className='text-xs uppercase text-muted-foreground'>
                Days logged
              </p>
              <p className='text-2xl font-bold text-primary mt-2'>
                {summary.daysLogged || 0}/{summary.expectedDays || 0}
              </p>
            </div>
            <CalendarDays className='w-6 h-6 text-amber-700' />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Today&apos;s work session</CardTitle>
        </CardHeader>
        <CardContent className='space-y-4'>
          {summary.today?.isOpen ? (
            <>
              <AttendanceTimer active startedAt={summary.today.clockInAt} />
              <Textarea
                className='min-h-[100px]'
                placeholder='Daily work summary required before clock-out'
                value={workLog}
                onChange={(event) => setWorkLog(event.target.value)}
              />
              <Button disabled={busy} onClick={() => submitClock(true)}>
                Clock out and save summary
              </Button>
            </>
          ) : (
            <Button
              disabled={busy || Boolean(summary.today)}
              onClick={() => submitClock(false)}
            >
              {summary.today
                ? summary.today.status === "Absent"
                  ? "Marked absent"
                  : "Workday completed"
                : "Clock in"}
            </Button>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Attendance history</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Clock in</TableHead>
                <TableHead>Clock out</TableHead>
                <TableHead>Total time</TableHead>
                <TableHead>Work log</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {attendance.map((entry) => (
                <TableRow key={entry.id}>
                  <TableCell>{entry.date}</TableCell>
                  <TableCell>{entry.clockIn || "—"}</TableCell>
                  <TableCell>{entry.clockOut || "—"}{entry.clockOutSource === "automatic" && <Badge variant="secondary" className="ml-2">Automatic</Badge>}</TableCell>
                  <TableCell className='font-medium'>
                    {entry.workedDuration ||
                      (entry.isOpen ? "In progress" : "—")}
                  </TableCell>
                  <TableCell className='max-w-sm whitespace-normal'>
                    {entry.workLog ||
                      (entry.status === "Absent"
                        ? "Clock-out missed"
                        : "In progress")}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        entry.status === "Absent"
                          ? "secondary"
                          : entry.status === "Late"
                            ? "secondary"
                            : "white"
                      }
                    >
                      {entry.status}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {!attendance.length && (
            <p className='py-8 text-center text-muted-foreground'>
              No attendance records yet.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default StaffAttendancePage;
