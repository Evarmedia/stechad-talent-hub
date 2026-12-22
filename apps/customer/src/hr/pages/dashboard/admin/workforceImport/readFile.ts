// Reads a staff list in the browser (13d): CSV or Excel (.xlsx), first sheet, first row = headers.
// The file never leaves the browser; only the mapped rows are sent to the server.
export const MAX_BYTES = 2 * 1024 * 1024;
export const MAX_ROWS = 500;
export type Sheet = { headers: string[]; rows: string[][] };

// RFC 4180 CSV: quoted fields, doubled quotes, commas and line breaks inside quotes, CRLF or LF. A leading
// BOM (Excel's "CSV UTF-8") is dropped. Semicolon files (some European Excel exports) are detected by the header.
export function parseCsv(text: string): string[][] {
  const source = text.replace(/^\uFEFF/, "");
  const firstLine = source.split(/\r?\n/, 1)[0] ?? "";
  const separator = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [], field = "", quoted = false;
  for (let index = 0; index < source.length; index++) {
    const char = source[index];
    if (quoted) {
      if (char === '"' && source[index + 1] === '"') { field += '"'; index++; }
      else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"' && field === "") quoted = true;
    else if (char === separator) { row.push(field); field = ""; }
    else if (char === "\n" || char === "\r") {
      if (char === "\r" && source[index + 1] === "\n") index++;
      row.push(field); rows.push(row); row = []; field = "";
    } else field += char;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  return rows;
}

const cell = (value: unknown) => value == null ? "" : value instanceof Date ? value.toISOString().slice(0, 10) : String(value).trim();

export function toSheet(table: unknown[][]): Sheet {
  const filled = table.map(row => row.map(cell)).filter(row => row.some(Boolean));
  if (!filled.length) throw new Error("The file is empty. Add a header row and one row per person.");
  const [headerRow, ...rows] = filled;
  const width = Math.max(...filled.map(row => row.length));
  const headers = Array.from({ length: width }, (_, index) => headerRow[index] || `Column ${index + 1}`);
  if (!rows.length) throw new Error("The file has headers but no people. Add one row per person.");
  if (rows.length > MAX_ROWS) throw new Error(`The file has ${rows.length} people. Import up to ${MAX_ROWS} at a time: split the file and import each part.`);
  return { headers, rows: rows.map(row => headers.map((_, index) => row[index] ?? "")) };
}

// FileReader, not file.text(): older Safari and jsdom lack Blob.text().
const textOf = (file: File) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result ?? ""));
  reader.onerror = () => reject(new Error("The file couldn't be read. Try again."));
  reader.readAsText(file);
});

export async function readFile(file: File): Promise<Sheet> {
  if (file.size > MAX_BYTES) throw new Error("The file is larger than 2 MB. Split it into smaller files.");
  const name = file.name.toLowerCase();
  if (name.endsWith(".csv")) return toSheet(parseCsv(await textOf(file)));
  if (name.endsWith(".xlsx")) {
    const { readSheet } = await import("read-excel-file/browser"); // loaded only when an Excel file is chosen
    try { return toSheet(await readSheet(file) as unknown[][]); }
    catch (cause) { if (cause instanceof Error && /people|empty|headers/.test(cause.message)) throw cause; throw new Error("This Excel file couldn't be read. Save it again as .xlsx or CSV and try again."); }
  }
  throw new Error("Choose a CSV or Excel (.xlsx) file. Older .xls files: save them as .xlsx or CSV first.");
}

// The template people download from the Upload step.
export const TEMPLATE_HEADERS = ["Email", "First name", "Last name", "HR role", "Department", "Job title"];

// One CSV from rows of text, quoting where needed: the template and the failed-rows download.
export const toCsv = (rows: string[][]) => rows.map(row => row.map(value => /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value).join(",")).join("\n") + "\n";
