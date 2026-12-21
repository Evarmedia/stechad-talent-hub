// CSV and Excel downloads of an "Ask your data" answer, built in the browser from its table. The top
// row names the question and how it was worked out (area, period, filters). Values hidden on screen
// because they come from fewer than 3 people stay blank here too.
import type { Supported } from "./askData";

export const HIDDEN_NOTE = "Some values are hidden because they come from fewer than 3 people.";
export const TOP_NOTE = "Showing the top 50.";
type Cell = string | number;

export function downloadRows(answer: Supported): Cell[][] {
  const { columns, rows, hidden, truncated } = answer.result;
  const notes = [...(truncated ? [TOP_NOTE] : []), ...(hidden ? [HIDDEN_NOTE] : [])];
  return [
    [answer.question, answer.explanation],
    [],
    columns.map((column, index) => (index ? column : column || answer.title)),
    ...rows.map(row => row.map(cell => cell ?? "")),
    ...(notes.length ? [[], ...notes.map(note => [note])] : []),
  ];
}

// "leave-by-department-2026-12-21.xlsx", dated today in the person's own time zone.
export function fileName(title: string, extension: "csv" | "xlsx", today = new Date()) {
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "ask-your-data";
  const date = [today.getFullYear(), today.getMonth() + 1, today.getDate()].map(part => String(part).padStart(2, "0")).join("-");
  return `${slug}-${date}.${extension}`;
}

// Text that a spreadsheet would read as a formula is kept as text.
const csvCell = (cell: Cell) => {
  if (typeof cell === "number") return String(cell);
  const text = /^[=+\-@\t\r]/.test(cell) ? `'${cell}` : cell;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};
export const toCsv = (rows: Cell[][]) => rows.map(row => row.map(csvCell).join(",")).join("\r\n");

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob), link = document.createElement("a");
  link.href = url; link.download = name; document.body.appendChild(link); link.click();
  setTimeout(() => { link.remove(); URL.revokeObjectURL(url); }, 0);
}

export async function download(answer: Supported, format: "csv" | "xlsx") {
  const rows = downloadRows(answer);
  if (format === "csv") return save(new Blob(["\uFEFF" + toCsv(rows)], { type: "text/csv;charset=utf-8" }), fileName(answer.title, "csv"));
  // Loaded on first use, so the page doesn't carry the spreadsheet library until someone downloads.
  const XLSX = await import("xlsx");
  const sheet = XLSX.utils.aoa_to_sheet(rows);
  sheet["!cols"] = answer.result.columns.map((_, index) => ({ wch: Math.min(40, Math.max(10, ...rows.slice(2).map(row => String(row[index] ?? "").length)) + 2) }));
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, "Answer");
  XLSX.writeFile(book, fileName(answer.title, "xlsx"));
}
