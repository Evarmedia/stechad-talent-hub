// "Describe who you need" (AI talent search): the filters the server checked, and how the Talents
// page applies them to the list it already has. The server sends each filter's kind, so the page
// needs no copy of the field catalog.
export type TalentFilter = { field: string; kind: "list" | "level" | "choice" | "number" | "yesno"; values: string[]; label: string };
export type TalentSearchAnswer =
  | { supported: true; query: string; filters: TalentFilter[]; notes: string[] }
  | { supported: false; query: string; message: string; notes: string[]; suggestions: string[] };

type Profile = Record<string, unknown> & { user?: { country?: string | null; browser_location_country?: string | null } };
const lower = (value: unknown) => String(value ?? "").trim().toLowerCase();
const known = (value: unknown) => value !== null && value !== undefined && value !== "";

function matches(talent: Profile, { field, kind, values }: TalentFilter) {
  const value = field === "country" ? talent.user?.country || talent.user?.browser_location_country : talent[field];
  const wanted = values.map(lower);
  if (kind === "list") return (Array.isArray(value) ? value : [value]).some(item => wanted.includes(lower(item)));
  if (kind === "level" || kind === "choice") return wanted.includes(lower(value)); // a level filter lists every level that passes
  // Unknown experience or an unanswered yes/no question never matches.
  if (kind === "number") return known(talent.years_of_experience) && (field === "years_max" ? Number(talent.years_of_experience) <= Number(values[0]) : Number(talent.years_of_experience) >= Number(values[0]));
  if (kind === "yesno") return known(value) && Boolean(value) === (values[0] === "yes");
  return true; // a kind this page doesn't know yet filters nothing out
}
// A talent shows when it matches every filter.
export const matchesAll = (talent: Profile, filters: TalentFilter[]) => filters.every(filter => matches(talent, filter));
