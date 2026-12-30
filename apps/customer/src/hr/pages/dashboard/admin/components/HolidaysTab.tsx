import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import HolidayCalendar from "@stechad/ui/HolidayCalendar";
import ReasonDialog from "@stechad/ui/ReasonDialog";
import { Button } from "@stechad/ui/button";
import { Input } from "@stechad/ui/input";
import { Label } from "@stechad/ui/label";
import { useToast } from "@stechad/ui/hooks/use-toast";
import apiService from "@stechad/platform-client/apiService";
import { lagosDay, shortDate } from "../overview";
import { holidayOn, holidayScope, type Holiday } from "../../staff/myWork";

const blank = { name: "", date: "", type: "Public holiday", region: "" };
const select = "h-10 w-full rounded-md border bg-background px-3 text-sm";

const fields = (item: Holiday | "new") => item === "new" ? blank : { name: item.name, date: item.date, type: item.type || blank.type, region: item.region || "" };

// The organization's holidays. Nigerian public holidays arrive by themselves; one that is edited here stops
// following STECHAD's corrections (public_holiday_id goes).
export default function HolidaysTab({ holidays, onChanged }: { holidays: Holiday[]; onChanged: () => Promise<void> }) {
  const { toast } = useToast();
  const [editing, setEditing] = useState<Holiday | "new" | null>(null), [removing, setRemoving] = useState<Holiday | null>(null);
  const [form, setForm] = useState(blank), [invalid, setInvalid] = useState("");
  const open = (item: Holiday | "new") => { setForm(fields(item)); setInvalid(""); setEditing(item); };
  const set = (change: Partial<typeof blank>) => setForm((current) => ({ ...current, ...change }));
  const validate = () => { const bad = !form.name.trim() ? "name" : !form.date ? "date" : ""; setInvalid(bad); if (bad) document.getElementById(`holiday-${bad}`)?.focus(); return !bad; };
  const save = async () => {
    const values = { ...form, name: form.name.trim(), region: form.region.trim() };
    if (editing === "new") await apiService.post("admin/holidays", values);
    else {
      // Only what was changed, so that a date corrected by STECHAD meanwhile is not put back.
      const before = fields(editing!); await apiService.put("admin/holidays", editing!.holiday_id, Object.fromEntries(Object.entries(values).filter(([key, value]) => value !== before[key as keyof typeof before])));
    }
    toast({ title: editing === "new" ? "Holiday added and everyone notified" : "Holiday updated" }); await onChanged();
  };
  const other = removing && holidayOn(holidays.filter((each) => each !== removing), removing.date), stays = other && !holidayScope(other) ? other : null;
  const remove = async () => { await apiService.delete("admin/holidays", removing!.holiday_id); toast({ title: "Holiday deleted" }); await onChanged(); };
  const find = (id: string) => holidays.find((each) => each.holiday_id === id)!;

  return <>
    <HolidayCalendar today={lagosDay()} holidays={holidays.map((each) => ({ id: each.holiday_id, name: each.name, date: each.date, expected: each.expected, note: holidayScope(each) }))}
      action={<Button onClick={() => open("new")}><Plus className="mr-1.5 h-4 w-4" />Add holiday</Button>}
      rowActions={({ id, name }) => <><Button size="icon" variant="ghost" aria-label={`Edit ${name}`} onClick={() => open(find(id))}><Pencil className="h-4 w-4" /></Button><Button size="icon" variant="ghost" aria-label={`Delete ${name}`} className="text-destructive hover:text-destructive" onClick={() => setRemoving(find(id))}><Trash2 className="h-4 w-4" /></Button></>} />
    {editing && <ReasonDialog title={editing === "new" ? "Add holiday" : "Edit holiday"} action={editing === "new" ? "Add and notify everyone" : "Save changes"} variant="default" requireReason={false} validate={validate} onConfirm={save} onClose={() => setEditing(null)}
      description={editing !== "new" && editing.public_holiday_id ? "This public holiday was filled in for you. Once you change it, STECHAD's corrections to it no longer reach your calendar." : "On a holiday for everyone, nobody is marked late and the day is not counted as a working day."}>
      <div className="space-y-4">
        <div className="space-y-2"><Label htmlFor="holiday-name">Name</Label><Input id="holiday-name" maxLength={120} value={form.name} aria-invalid={invalid === "name"} aria-describedby={invalid === "name" ? "holiday-problem" : undefined} onChange={(event) => set({ name: event.target.value })} /></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2"><Label htmlFor="holiday-date">Date</Label><Input id="holiday-date" type="date" min="2000-01-01" max="2099-12-31" value={form.date} aria-invalid={invalid === "date"} aria-describedby={invalid === "date" ? "holiday-problem" : undefined} onChange={(event) => set({ date: event.target.value })} /></div>
          <div className="space-y-2"><Label htmlFor="holiday-type">Type</Label><select id="holiday-type" className={select} value={form.type} onChange={(event) => set({ type: event.target.value })}>{[...new Set(["Public holiday", "Regional", "Optional", form.type])].map((type) => <option key={type}>{type}</option>)}</select></div>
        </div>
        <div className="space-y-2"><Label htmlFor="holiday-region">Region (optional)</Label><Input id="holiday-region" value={form.region} aria-describedby="holiday-region-help" onChange={(event) => set({ region: event.target.value })} /><p id="holiday-region-help" className="text-sm text-text-muted">Leave it empty when everyone has the day off. A regional or optional day still counts as a working day.</p></div>
        {invalid && <p id="holiday-problem" role="alert" className="text-sm text-destructive">{invalid === "name" ? "Enter a name." : "Choose a date."}</p>}
      </div>
    </ReasonDialog>}
    {removing && <ReasonDialog title={`Delete ${removing.name}?`} description={`${shortDate(removing.date)} ${stays ? `stays a day off for ${stays.name}` : `becomes a normal day again${holidayScope(removing) ? "" : ", and arrivals on it are marked early, on time or late"}`}. ${removing.public_holiday_id ? "This public holiday will not be filled in again." : ""}`} action="Delete holiday" requireReason={false} onConfirm={remove} onClose={() => setRemoving(null)} />}
  </>;
}
