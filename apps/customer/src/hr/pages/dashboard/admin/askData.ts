// Shapes and helpers for the "Ask your data" page (analytics/ask and its saved threads).

// Where a saved answer sits: its thread and its position there. Pins are made from these.
export type AnswerSource = { thread_id: string; entry: number };
export type PinSource = AnswerSource & { pin_id: string };
export type AskOverview = { areas: string[]; not_in_plan: string[]; suggestions: string[]; pins: PinSource[]; pin_limit: number };
export type AskResult = { columns: string[]; rows: Array<Array<string | number | null>>; unit: "count" | "money" | "average" | string; truncated: boolean; hidden?: boolean };
export type AskAnswer =
  | { supported: true; question: string; title: string; answer: string; chart: "line" | "bar" | "pie" | "table"; plan: AskPlan; explanation: string; result: AskResult }
  | { supported: false; question: string; message: string; suggestions: string[] };
export type AskPlan = { group_by?: string; period_from?: string; period_to?: string };
// A question in the thread on screen. `askedOn` marks one reopened from history; `unavailable` holds
// the saved summary of a question the organization can no longer run; `source` is where it is saved.
export type ThreadEntry = { id: number; question: string; answer?: AskAnswer; error?: string; askedOn?: string; unavailable?: { summary: string }; source?: AnswerSource };
export type AskThreadSummary = { thread_id: string; title: string; questions: number; updated_at: string };
export type AskThreadList = { threads: AskThreadSummary[]; limit: number };
type Saved = { question: string; asked_at: string };
export type SavedEntry =
  | Saved & { supported: true; available: true; title: string; summary: string; chart: Supported["chart"]; plan: Supported["plan"]; explanation: string; result: AskResult }
  | Saved & { supported: true; available: false; title: string; summary: string }
  | Saved & { supported: false; message: string; suggestions: string[] };
export type AskOpenedThread = { thread_id: string; title: string; entries: SavedEntry[] };
export type Supported = Extract<AskAnswer, { supported: true }>;
// What a chart or table needs, from an answer or a pin.
export type Figures = Pick<Supported, "title" | "chart" | "plan" | "result">;
export type Pin =
  | { pin_id: string; title: string; thread_id: string | null; entry: number | null; available: true; chart: Supported["chart"]; plan: AskPlan; explanation: string; result: AskResult }
  | { pin_id: string; title: string; thread_id: string | null; entry: number | null; available: false };
export type PinList = { pins: Pin[]; limit: number };

// A reopened thread as cards: today's figures with the summary from when it was asked.
export const fromSaved = (threadId: string, entries: SavedEntry[], nextId: () => number): ThreadEntry[] => entries.map((entry, index) => {
  const base = { id: nextId(), question: entry.question, askedOn: entry.asked_at, source: { thread_id: threadId, entry: index } };
  // Told apart by their fields: with strict checks off, TypeScript does not narrow on `supported`.
  if ("message" in entry) return { ...base, answer: { supported: false, question: entry.question, message: entry.message, suggestions: entry.suggestions } };
  if (!("result" in entry)) return { ...base, unavailable: { summary: entry.summary } };
  const { title, summary, chart, plan, explanation, result } = entry;
  return { ...base, answer: { supported: true, question: entry.question, title, answer: summary, chart, plan, explanation, result } };
});
// "Nov 2026 to Dec 2026", or "As of today" for counts with no period.
const month = (key: string) => new Date(`${key}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });
export const periodOf = (plan: AskPlan) => plan.period_from && plan.period_to ? (plan.period_from === plan.period_to ? month(plan.period_from) : `${month(plan.period_from)} to ${month(plan.period_to)}`) : "As of today";
export const shortDate = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export const MAX_QUESTIONS = 10;
// Burgundy first, then slate, amber, teal and grey (DESIGN.md: no violet).
export const SERIES_COLOURS = ["#8B0000", "#475569", "#B45309", "#0F766E", "#6B7280"];
export const colour = (index: number) => SERIES_COLOURS[index % SERIES_COLOURS.length];

// Hidden values (from fewer than 3 people) stay null, so the chart leaves a gap rather than a zero.
// Rows become Recharts records keyed s0, s1, … since column names can hold dots, which Recharts reads as paths.
export const chartData = (result: AskResult) => result.rows.map(([label, ...values]) =>
  Object.fromEntries([["label", String(label)], ...values.map((value, index) => [`s${index}`, value === null ? null : Math.round(Number(value) * 100) / 100])]));

export const formatValue = (value: string | number | null, unit: string) => value === null ? "Fewer than 3 people" : typeof value !== "number" ? value
  : value.toLocaleString(undefined, unit === "money" ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : { maximumFractionDigits: unit === "average" ? 1 : 0 });
