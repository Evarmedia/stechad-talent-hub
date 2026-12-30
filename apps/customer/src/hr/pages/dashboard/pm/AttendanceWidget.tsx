import { Skeleton } from "@stechad/ui/skeleton";
import ServerDataState from "../../../../components/ServerDataState";
import AttendanceTimer from "../../../components/AttendanceTimer";
import WorkSummaryBox from "../../../components/WorkSummaryBox";
import { Badge } from "@stechad/ui/badge";
import { Button } from "@stechad/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@stechad/ui/card";
import { useToast } from "@stechad/ui/hooks/use-toast";
import apiService from "@stechad/platform-client/apiService";
import { Clock3, Loader2, LogIn, LogOut } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { onWorkforceChange } from "../../../lib/workforceChanged";
import IntervalClock from "../staff/components/IntervalClock";
import { useClock, type AttendanceSummary } from "../staff/myWork";

type Summary = Partial<AttendanceSummary> & { currentStatus?: string };

const getErrorMessage = (error: unknown) => {
  if (error instanceof Error) return error.message;
  if (typeof error === "object" && error !== null && "message" in error && typeof error.message === "string") return error.message;
  return "An unexpected error occurred.";
};

const ProjectManagerAttendanceWidget = () => {
  const { toast } = useToast();
  const loadVersion = useRef(0);
  const [summary, setSummary] = useState<Summary>({});
  const [workLog, setWorkLog] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadAttendance = useCallback(async (showError = true) => {
    const version = ++loadVersion.current;
    try {
      const response = await apiService.get("staff/attendance");
      const payload = response?.data || response || {};
      if (version !== loadVersion.current) return;
      setSummary(payload.summary || {});
      setLoadError(null);
    } catch (error) {
      if (version !== loadVersion.current) return;
      setLoadError(getErrorMessage(error));
      if (showError) {
        toast({ title: "Could not load attendance", description: getErrorMessage(error), variant: "destructive" });
      }
    } finally {
      if (version === loadVersion.current) setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadAttendance();
    const interval = window.setInterval(() => void loadAttendance(false), 60_000);
    const stop = onWorkforceChange(() => void loadAttendance(false));
    return () => { window.clearInterval(interval); stop(); };
  }, [loadAttendance]);

  const submitClock = async (clockOut: boolean) => {
    if (clockOut && !workLog.trim()) {
      toast({ title: "Daily summary required", description: "Add a work summary before clocking out.", variant: "destructive" });
      return;
    }

    setBusy(true);
    try {
      await apiService.post(
        clockOut ? "staff/attendance/clock-out" : "staff/attendance/clock-in",
        clockOut ? { work_log: workLog.trim() } : {},
      );
      toast({ title: clockOut ? "Clocked out" : "Clocked in" });
      setWorkLog("");
      setLoading(true);
      await loadAttendance();
    } catch (error) {
      toast({ title: "Attendance action failed", description: getErrorMessage(error), variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const refresh = useCallback(() => loadAttendance(false), [loadAttendance]), clock = useClock(refresh);
  const isOpen = Boolean(summary.today?.isOpen);
  const completedToday = Boolean(summary.today) && !isOpen;

  return (
    <Card className="mb-8">
      <CardHeader className="pb-3">
        <CardTitle className="flex flex-col gap-3 text-lg sm:flex-row sm:items-center sm:justify-between">
          <span className="flex items-center gap-2">
            <Clock3 className="h-5 w-5 text-primary" />
            Today&apos;s work session
          </span>
          <div className="flex items-center gap-2">
            {loading ? <Skeleton className="h-6 w-28" /> : <Badge variant={isOpen ? "white" : "secondary"}>{loadError ? "Status unavailable" : summary.currentStatus || "Not clocked in"}</Badge>}
            <Button asChild variant="outline" size="sm" className="text-xs">
              <Link to="/dashboard/pm/attendance">View attendance</Link>
            </Button>
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {loading ? (
          <div className="flex items-center gap-2 py-3 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading today&apos;s attendance...
          </div>
        ) : loadError && !summary.clock ? <ServerDataState title="Attendance" error={loadError} onRetry={() => { setLoading(true); void loadAttendance(); }} /> : summary.clock?.type === "interval" ? <IntervalClock entry={summary.today || null} rule={summary.clock} clock={clock} refresh={refresh} wide /> : isOpen ? (
          <>
            <AttendanceTimer active startedAt={summary.today.clockInAt} compact />
            <WorkSummaryBox
              className="min-h-[90px]"
              aria-label="What did you complete today?"
              placeholder="Add the work completed today before clocking out"
              value={workLog}
              onChange={setWorkLog}
              disabled={busy}
            />
            <Button type="button" onClick={() => void submitClock(true)} disabled={busy}>
              {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <LogOut className="mr-2 h-4 w-4" />}
              {busy ? "Clocking out..." : "Clock out and save summary"}
            </Button>
          </>
        ) : (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">
              {completedToday
                ? summary.today.status === "Absent"
                  ? "Today has been marked absent."
                  : "Your work session for today is complete."
                : "Clock in to start tracking your workday."}
            </p>
            <Button type="button" onClick={() => void submitClock(false)} disabled={busy || completedToday}>
              {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <LogIn className="mr-2 h-4 w-4" />}
              {busy ? "Clocking in..." : completedToday ? "Workday completed" : "Clock in"}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default ProjectManagerAttendanceWidget;
