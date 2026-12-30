import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { Badge } from './components/badge';
import { Button } from './components/button';
import { Card } from './components/card';
import { cn } from './lib/utils';

export type CalendarHoliday = { id: string; name: string; date: string; expected?: boolean; note?: string };

// Dates are calendar days ("2027-03-10"), so they are worked out in UTC and never shift with the device.
const format = (date: string, options: Intl.DateTimeFormatOptions) => new Date(date).toLocaleDateString('en-GB', { ...options, timeZone: 'UTC' });
const long = (date: string) => format(date, { weekday: 'long', day: 'numeric', month: 'long' });
const away = (date: string, today: string) => { const days = Math.round((Date.parse(date) - Date.parse(today)) / 86_400_000); return days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : days > 1 ? `In ${days} days` : ''; };

// Opens and closes the part of a card below its heading. `name` says what it opens.
export const FoldButton = ({ name, open, onChange }: { name: string; open: boolean; onChange: (open: boolean) => void }) =>
  <Button type="button" size="icon" variant="ghost" className="shrink-0" aria-label={name} aria-expanded={open} title={open ? 'Collapse' : 'Expand'} onClick={() => onChange(!open)}><ChevronDown className={cn('h-4 w-4 transition-transform motion-reduce:transition-none', open && 'rotate-180')} /></Button>;

// A year of holidays: twelve small months beside the list of that year's holidays. Choosing a day marks it in the
// list, and the other way round. It opens on the year of the next holiday. `action` sits in the heading,
// `rowActions` at the end of each row and `expectedAction` beside the Expected badge. `collapsible` lets
// people fold it down to the year and the next holiday.
export default function HolidayCalendar({ holidays, today, action, rowActions, expectedAction, collapsible = false }: { holidays: CalendarHoliday[]; today: string; action?: ReactNode; rowActions?: (holiday: CalendarHoliday) => ReactNode; expectedAction?: (holiday: CalendarHoliday) => ReactNode; collapsible?: boolean }) {
  const sorted = [...holidays].sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name));
  const next = sorted.find(each => each.date >= today), years = [today, ...sorted.map(each => each.date)].map(date => Number(date.slice(0, 4)));
  const [chosen, setChosen] = useState<number | null>(null), [day, setDay] = useState<string | null>(null), [open, setOpen] = useState(true);
  const first = Math.min(...years), last = Math.max(...years), year = Math.min(last, Math.max(first, chosen ?? Number((next?.date || today).slice(0, 4))));
  const shown = sorted.filter(each => each.date.startsWith(`${year}-`));
  const strip = useRef<HTMLDivElement>(null), list = useRef<HTMLUListElement>(null);
  // At most four months in a row, so the last row is always full. Below lg the months are one strip: it starts at the chosen day, or at the first month still to come.
  const focus = day?.startsWith(`${year}-`) ? day : shown.find(each => each.date >= today)?.date || (today.startsWith(`${year}-`) ? today : `${year}-01-01`), month = Number(focus.slice(5, 7)) - 1;
  useEffect(() => { const row = strip.current, card = row?.children[month] as HTMLElement | undefined; if (row && card) row.scrollLeft = card.offsetLeft - row.offsetLeft; }, [month, year, open]);
  const move = (by: number) => { setChosen(year + by); setDay(null); };
  const choose = (date: string) => { setDay(date); setChosen(year); };

  return <Card className="overflow-hidden"><div className={cn('grid', open && 'min-[1400px]:grid-cols-[minmax(0,1fr)_24rem]')}>
    <div className="min-w-0 p-4 md:p-6">
      <div className={cn('flex items-start justify-between gap-3', open && 'mb-5', !collapsible && 'flex-wrap')}>
        <div className="min-w-0"><h2 className="text-lg font-semibold tabular-nums" aria-live="polite">{collapsible ? `Holidays in ${year}` : year}</h2>
          <p className="mt-0.5 text-sm text-text-muted">{next ? <>Next: <span className="font-medium text-foreground">{next.name}</span>, {long(next.date)}{next.expected && ' (expected)'}</> : 'No holidays coming up'}</p></div>
        <div className={cn('flex items-center gap-1', !collapsible && 'flex-wrap')}>
          {open && <><Button type="button" size="icon" variant="ghost" aria-label="Previous year" disabled={year <= first} onClick={() => move(-1)}><ChevronLeft className="h-4 w-4" /></Button>
          <Button type="button" size="icon" variant="ghost" aria-label="Next year" disabled={year >= last} onClick={() => move(1)}><ChevronRight className="h-4 w-4" /></Button></>}{action}{collapsible && <FoldButton name="Holiday calendar" open={open} onChange={setOpen} />}
        </div>
      </div>
      {open && <div ref={strip} role="group" aria-label={`Holidays in ${year}`} className="-mx-4 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 pb-2 md:-mx-6 md:scroll-px-6 md:px-6 lg:mx-0 lg:grid lg:grid-cols-[repeat(auto-fill,minmax(max(10.5rem,(100%-4.5rem)/4),1fr))] lg:gap-x-6 lg:gap-y-7 lg:overflow-visible lg:px-0 lg:pb-0">
        {Array.from({ length: 12 }, (_, index) => {
          const start = `${year}-${String(index + 1).padStart(2, '0')}`, offset = (new Date(`${start}-01`).getUTCDay() + 6) % 7, size = new Date(Date.UTC(year, index + 1, 0)).getUTCDate();
          return <div key={start} className="w-[17rem] shrink-0 snap-start lg:w-auto">
            <h3 className={cn('mb-2 text-sm font-semibold', start < today.slice(0, 7) && 'text-text-muted')}>{format(`${start}-01`, { month: 'long' })}</h3>
            <div className="grid grid-cols-7 text-center text-xs tabular-nums">
              {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((name, at) => <span key={at} aria-hidden className="pb-1 text-text-muted">{name}</span>)}
              {Array.from({ length: size }, (_, at) => {
                const date = `${start}-${String(at + 1).padStart(2, '0')}`, here = shown.filter(each => each.date === date), quiet = date < today || (offset + at) % 7 > 4;
                const place = { gridColumnStart: at ? undefined : offset + 1 }, base = 'mx-auto flex h-9 w-9 max-w-full items-center justify-center rounded-md lg:h-8 lg:w-8';
                if (!here.length) return <span key={date} aria-hidden style={place} className={cn(base, quiet && 'text-text-muted', date === today && 'rounded-full bg-primary font-semibold text-white')}>{at + 1}</span>;
                const expected = here.every(each => each.expected);
                return <button key={date} type="button" style={place} aria-pressed={day === date} title={here.map(each => each.name).join(', ')} aria-label={[long(date), ...here.map(each => `${each.name}${each.expected ? ', expected' : ''}`)].join(', ')}
                  onClick={() => { choose(date); list.current?.querySelector(`[data-date="${date}"]`)?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' }); }}
                  className={cn(base, 'border p-0 font-semibold text-amber-900 transition-colors hover:border-amber-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1', expected ? 'border-dashed border-amber-700 bg-transparent' : 'border-transparent bg-amber-100', date === today && 'underline underline-offset-2', day === date && 'border-solid border-amber-800 bg-amber-800 text-white')}>{at + 1}</button>;
              })}
            </div>
          </div>;
        })}
      </div>}
    </div>
    {open && <section aria-label={`${year} holidays`} className="border-t bg-muted/40 p-4 md:p-6 min-[1400px]:border-l min-[1400px]:border-t-0">
      <h2 className="text-sm font-semibold">{shown.length} {shown.length === 1 ? 'holiday' : 'holidays'} in {year}</h2>
      {shown.some(each => each.expected) && <p className="mt-1 text-sm text-text-muted">Dates marked Expected wait for the government to confirm them.</p>}
      {shown.length ? <ul ref={list} className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(min(19rem,100%),1fr))] gap-x-10 text-sm">{shown.map(each => <li key={each.id} data-date={each.date} className={cn('-mx-2 flex flex-wrap content-start items-start gap-1 border-b px-2 py-2.5 transition-colors', day === each.date && 'bg-amber-100')}>
        <button type="button" aria-pressed={day === each.date} onClick={() => choose(each.date)} className="flex min-w-0 flex-1 items-start gap-3 rounded-sm border-0 bg-transparent p-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
          <span aria-hidden className={cn('w-9 shrink-0 text-center leading-tight', each.date < today && 'text-text-muted')}><span className="block text-lg font-semibold tabular-nums">{Number(each.date.slice(8))}</span><span className="block text-xs text-text-muted">{format(each.date, { month: 'short' })}</span></span>
          <span className="min-w-0 flex-1"><span className={cn('block break-words font-medium', each.date < today && 'text-text-muted')}>{each.name}</span>
            <span className="block text-text-muted"><span className="sr-only">{long(each.date)}</span><span aria-hidden>{format(each.date, { weekday: 'long' })}</span>{away(each.date, today) && `, ${away(each.date, today).toLowerCase()}`}</span>
            {each.note && <span className="block text-text-muted">{each.note}</span>}</span>
        </button>
        {rowActions && <div className="flex shrink-0 gap-1">{rowActions(each)}</div>}
        {each.expected && <div className="flex w-full items-center gap-2 pl-12"><Badge variant="outline" className="border-dashed border-amber-700 font-medium text-amber-900">Expected</Badge>{expectedAction?.(each)}</div>}
      </li>)}</ul> : <p className="mt-3 text-sm text-text-muted">No holidays in {year}.</p>}
    </section>}
  </div></Card>;
}
