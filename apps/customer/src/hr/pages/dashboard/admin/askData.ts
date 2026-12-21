// Shapes and helpers for the "Ask your data" page (GET and POST analytics/ask).

export type AskOverview = { areas: string[]; not_in_plan: string[]; suggestions: string[] };
export type AskResult = { columns: string[]; rows: Array<Array<string | number | null>>; unit: "count" | "money" | "average" | string; truncated: boolean; hidden?: boolean };
export type AskAnswer =
  | { supported: true; question: string; title: string; answer: string; chart: "line" | "bar" | "pie" | "table"; plan: { group_by?: string }; explanation: string; result: AskResult }
  | { supported: false; question: string; message: string; suggestions: string[] };
export type ThreadEntry = { id: number; question: string; answer?: AskAnswer; error?: string };

export const MAX_QUESTIONS = 10;
// Burgundy first, then slate, amber, teal and grey (DESIGN.md: no violet).
export const SERIES_COLOURS = ["#8B0000", "#475569", "#B45309", "#0F766E", "#6B7280"];
export const colour = (index: number) => SERIES_COLOURS[index % SERIES_COLOURS.length];

// Earlier answered questions travel with a follow-up as plans only, never as numbers.
export const contextFor = (thread: ThreadEntry[]) => thread
  .flatMap(entry => entry.answer?.supported ? [{ question: entry.question, plan: entry.answer.plan }] : [])
  .slice(-(MAX_QUESTIONS - 1));

// Hidden values (from fewer than 3 people) stay null, so the chart leaves a gap rather than a zero.
// Rows become Recharts records keyed s0, s1, … since column names can hold dots, which Recharts reads as paths.
export const chartData = (result: AskResult) => result.rows.map(([label, ...values]) =>
  Object.fromEntries([["label", String(label)], ...values.map((value, index) => [`s${index}`, value === null ? null : Math.round(Number(value) * 100) / 100])]));

export const formatValue = (value: string | number | null, unit: string) => value === null ? "Fewer than 3 people" : typeof value !== "number" ? value
  : value.toLocaleString(undefined, unit === "money" ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : { maximumFractionDigits: unit === "average" ? 1 : 0 });
