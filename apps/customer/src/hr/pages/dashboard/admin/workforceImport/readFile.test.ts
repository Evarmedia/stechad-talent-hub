import { expect, it } from "vitest";
import { MAX_ROWS, parseCsv, readFile, toSheet } from "./readFile";

it("parses CSV with quotes, doubled quotes, commas and line breaks in fields, CRLF and a BOM", () => {
  expect(parseCsv('\uFEFFEmail,Name\r\nada@x.co,"Obi, Ada"\r\ntunde@x.co,"Says ""hi""\nthere"\r\n')).toEqual([["Email", "Name"], ["ada@x.co", "Obi, Ada"], ["tunde@x.co", 'Says "hi"\nthere']]);
  expect(parseCsv("Email;Name\nada@x.co;Ada")).toEqual([["Email", "Name"], ["ada@x.co", "Ada"]]);
  expect(parseCsv("a,b\n1,2")).toEqual([["a", "b"], ["1", "2"]]);
});

it("turns a table into headers and padded rows, dropping blank rows, with clear limits", () => {
  expect(toSheet([["Email", "", "Team"], ["ada@x.co", "Ada"], ["", "", ""], ["tunde@x.co", null, "Ops", "extra"]])).toEqual({ headers: ["Email", "Column 2", "Team", "Column 4"], rows: [["ada@x.co", "Ada", "", ""], ["tunde@x.co", "", "Ops", "extra"]] });
  expect(() => toSheet([])).toThrow(/empty/);
  expect(() => toSheet([["Email"]])).toThrow(/no people/);
  expect(() => toSheet([["Email"], ...Array.from({ length: MAX_ROWS + 1 }, () => ["a@b.co"])])).toThrow(/up to 100/);
});

it("refuses other file types and files over 2 MB", async () => {
  await expect(readFile(new File(["x"], "staff.xls"))).rejects.toThrow(/CSV or Excel/);
  await expect(readFile(new File([new Uint8Array(2 * 1024 * 1024 + 1)], "staff.csv"))).rejects.toThrow(/2 MB/);
  expect(await readFile(new File(["Email\nada@x.co"], "staff.csv"))).toEqual({ headers: ["Email"], rows: [["ada@x.co"]] });
});
