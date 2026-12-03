import { formatBirthday } from "../../../lib/birthday";
import ServerDataState from "../../../../components/ServerDataState";
import { useServerState } from "../../../../hooks/useServerState";
import { Badge } from "@stechad/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@stechad/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@stechad/ui/table";
import { useToast } from "@stechad/ui/hooks/use-toast";
import { getErrorMessage } from "@stechad/platform-client/errors";
import apiService from "@stechad/platform-client/apiService";
import { CalendarDays } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

type Holiday = { holiday_id: string; name: string; date: string; type: string; region?: string | null };
type Birthday = { id: string; name: string; monthDay?: string; date: string; daysAway: number };

const StaffHolidaysPage = () => {
  const { toast } = useToast();
  const { loading, error, start, resolve, reject } = useServerState();
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [birthdays, setBirthdays] = useState<Birthday[]>([]);

  const load = useCallback(async () => {
    start();
    try {
      const [holidayResponse, birthdayResponse] = await Promise.all([apiService.get("staff/holidays"), apiService.get("staff/birthdays")]);
      setHolidays(holidayResponse?.data || holidayResponse || []);
      setBirthdays(birthdayResponse?.data || birthdayResponse || []);
      resolve();
    } catch (cause) { reject(cause); }
  }, [start, resolve, reject]);
  useEffect(() => { void load(); }, [load]);


  if (loading || error) return <ServerDataState title="Holidays & birthdays" error={error} onRetry={() => void load()} />;
  return (
    <div className="p-4 md:p-8 mx-auto space-y-6">
      <div><p className="text-xs uppercase tracking-[0.2em] text-primary/80">STECHAD People</p><h1 className="text-2xl font-bold text-primary">Holidays & birthdays</h1></div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card><CardContent className="p-5 flex justify-between"><div><p className="text-xs uppercase text-muted-foreground">Upcoming holidays</p><p className="text-2xl font-bold text-primary mt-2">{holidays.length}</p></div><CalendarDays className="w-5 h-5 text-primary" /></CardContent></Card>
        <Card><CardContent className="p-5"><p className="text-xs uppercase text-muted-foreground">Birthdays in 60 days</p><p className="text-2xl font-bold text-primary mt-2">{birthdays.length}</p></CardContent></Card>
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-[1.2fr_0.8fr] gap-6">
        <Card><CardHeader><CardTitle>Holiday calendar</CardTitle></CardHeader><CardContent><Table><TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Date</TableHead><TableHead>Type</TableHead><TableHead>Region</TableHead></TableRow></TableHeader><TableBody>{holidays.map((item) => <TableRow key={item.holiday_id}><TableCell>{item.name}</TableCell><TableCell>{item.date}</TableCell><TableCell><Badge variant="secondary">{item.type}</Badge></TableCell><TableCell>{item.region || "All locations"}</TableCell></TableRow>)}</TableBody></Table></CardContent></Card>
        <Card><CardHeader><CardTitle>Upcoming birthdays</CardTitle></CardHeader><CardContent className="space-y-3">{birthdays.map((item) => <div key={item.id} className="flex justify-between rounded-lg border p-3"><div><p className="font-medium">{item.name}</p><p className="text-sm text-muted-foreground">{formatBirthday(item.monthDay || item.date)}</p></div><Badge variant="outline">{item.daysAway === 0 ? "Today" : `${item.daysAway} days`}</Badge></div>)}{!birthdays.length && <p className="text-sm text-muted-foreground">No birthdays in the next 60 days.</p>}</CardContent></Card>
      </div>
    </div>
  );
};

export default StaffHolidaysPage;
