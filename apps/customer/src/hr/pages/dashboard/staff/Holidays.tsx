import { formatBirthday } from "../../../lib/birthday";
import ServerDataState from "../../../../components/ServerDataState";
import { useServerState } from "../../../../hooks/useServerState";
import HolidayCalendar, { FoldButton } from "@stechad/ui/HolidayCalendar";
import { Card } from "@stechad/ui/card";
import apiService from "@stechad/platform-client/apiService";
import { lagosDay } from "../admin/overview";
import { holidayScope, type Holiday } from "./myWork";
import { useCallback, useEffect, useState } from "react";

type Birthday = { id: string; name: string; monthDay?: string; date: string; daysAway: number };

const StaffHolidaysPage = () => {
  const { loading, error, start, resolve, reject } = useServerState();
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [birthdays, setBirthdays] = useState<Birthday[]>([]), [open, setOpen] = useState(true);

  const load = useCallback(async () => {
    start();
    try {
      const [holidayResponse, birthdayResponse] = await Promise.all([apiService.get("staff/holidays", { all: true }), apiService.get("staff/birthdays")]);
      setHolidays(holidayResponse?.data || holidayResponse || []);
      setBirthdays(birthdayResponse?.data || birthdayResponse || []);
      resolve();
    } catch (cause) { reject(cause); }
  }, [start, resolve, reject]);
  useEffect(() => { void load(); }, [load]);

  if (loading || error) return <ServerDataState title="Holidays & birthdays" error={error} onRetry={() => void load()} />;
  return (
    <div className="mx-auto max-w-[90rem] space-y-6 p-4 md:p-8">
      <h1 className="text-2xl font-bold tracking-tight text-primary">Holidays & birthdays</h1>
      <HolidayCalendar collapsible today={lagosDay()} holidays={holidays.map((each) => ({ id: each.holiday_id, name: each.name, date: each.date, expected: each.expected, note: holidayScope(each) }))} />
      <Card className="p-4 md:p-6">
        <div className="flex items-start justify-between gap-3"><div><h2 className="text-lg font-semibold">Upcoming birthdays</h2><p className="mt-0.5 text-sm text-text-muted">{birthdays.length ? `${birthdays.length} in the next 60 days` : "No birthdays in the next 60 days."}</p></div>{birthdays.length > 0 && <FoldButton name="Upcoming birthdays" open={open} onChange={setOpen} />}</div>
        {open && birthdays.length > 0 && <ul className="mt-3 grid gap-x-10 text-sm sm:grid-cols-2 xl:grid-cols-3">{birthdays.map((item) => <li key={item.id} className="flex items-start justify-between gap-3 border-b py-2.5"><span className="min-w-0"><span className="block break-words font-medium">{item.name}</span><span className="text-text-muted">{formatBirthday(item.monthDay || item.date)}</span></span><span className="shrink-0 text-text-muted">{item.daysAway === 0 ? "Today" : item.daysAway === 1 ? "Tomorrow" : `In ${item.daysAway} days`}</span></li>)}</ul>}
      </Card>
    </div>
  );
};

export default StaffHolidaysPage;
