// Shapes and helpers for the "Ask your data" page (analytics/ask and its saved threads).

export type AskOverview = { areas: string[]; not_in_plan: string[]; suggestions: string[] };
export type AskResult = { columns: string[]; rows: Array<Array<string | number | null>>; unit: "count" | "money" | "average" | string; truncated: boolean; hidden?: boolean };
export type AskAnswer =
  | { supported: true; question: string; title: string; answer: string; chart: "line" | "bar" | "pie" | "table"; plan: { group_by?: string }; explanation: string; result: AskResult }
  | { supported: false; question: string; message: string; suggestions: string[] };
// A question in the thread on screen. `askedOn` marks one reopened from history; `unavailable` holds
// the saved summary of a question the organization can no longer run.
export type ThreadEntry = { id: number; question: string; answer?: AskAnswer; error?: string; askedOn?: string; unavailable?: { summary: string } };
export type AskThreadSummary = { thread_id: string; title: string; questions: number; updated_at: string };
export type AskThreadList = { threads: AskThreadSummary[]; limit: number };
type Saved = { question: string; asked_at: string };
export type SavedEntry =
  | Saved & { supported: true; available: true; title: string; summary: string; chart: Supported["chart"]; plan: Supported["plan"]; explanation: string; result: AskResult }
  | Saved & { supported: true; available: false; title: string; summary: string }
  | Saved & { supported: false; message: string; suggestions: string[] };
export type AskOpenedThread = { thread_id: string; title: string; entries: SavedEntry[] };
export type Supported = Extract<AskAnswer, { supported: true }>;

// A reopened thread as cards: today's figures with the summary from when it was asked.
export const fromSaved = (entries: SavedEntry[], nextId: () => number): ThreadEntry[] => entries.map(entry => {
  const base = { id: nextId(), question: entry.question, askedOn: entry.asked_at };
  // Told apart by their fields: with strict checks off, TypeScript does not narrow on `supported`.
  if ("message" in entry) return { ...base, answer: { supported: false, question: entry.question, message: entry.message, suggestions: entry.suggestions } };
  if (!("result" in entry)) return { ...base, unavailable: { summary: entry.summary } };
  const { title, summary, chart, plan, explanation, result } = entry;
  return { ...base, answer: { supported: true, question: entry.question, title, answer: summary, chart, plan, explanation, result } };
});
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
