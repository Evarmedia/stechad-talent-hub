// "Describe who you need" (AI talent search): the filters the server checked, and how the Talents
// page applies them to the list it already has. Fields and meanings match the server's catalog.
export type TalentFilter = { field: string; values: string[]; label: string };
export type TalentSearchAnswer =
  | { supported: true; query: string; filters: TalentFilter[]; notes: string[] }
  | { supported: false; query: string; message: string; notes: string[]; suggestions: string[] };

type Profile = Record<string, unknown> & { user?: { country?: string | null; browser_location_country?: string | null } };
const LEVELS: Record<string, string[]> = {
  skill_level: ["beginner", "intermediate", "advanced", "expert"],
  language_proficiency: ["basic", "conversational", "fluent", "native"],
};
const lower = (value: unknown) => String(value ?? "").trim().toLowerCase();
const listOf = (talent: Profile, field: string) => field === "country"
  ? [talent.user?.country || talent.user?.browser_location_country].filter(Boolean).map(lower)
  : (Array.isArray(talent[field]) ? (talent[field] as unknown[]) : []).map(lower);

function matches(talent: Profile, { field, values }: TalentFilter) {
  if (["specialization", "certifications", "languages", "project_types", "country"].includes(field)) {
    const has = listOf(talent, field);
    return values.some(value => has.includes(lower(value)));
  }
  if (LEVELS[field]) return LEVELS[field].indexOf(lower(talent[field])) >= LEVELS[field].indexOf(values[0]);
  const years = talent.years_of_experience;
  if (field === "years_min" || field === "years_max") {
    if (years === null || years === undefined || years === "") return false;
    return field === "years_min" ? Number(years) >= Number(values[0]) : Number(years) <= Number(values[0]);
  }
  if (field === "availability") return values.includes(lower(talent.availability));
  return Boolean(talent[field]) === (values[0] === "yes");
}
// A talent shows when it matches every filter.
export const matchesAll = (talent: Profile, filters: TalentFilter[]) => filters.every(filter => matches(talent, filter));
