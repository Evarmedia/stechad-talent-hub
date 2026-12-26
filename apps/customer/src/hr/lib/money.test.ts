import { expect, it } from "vitest";
import { fromMinor, splitGross, toMinor } from "./money";

it.each([["350,000", 35000000], ["₦350,000.50", 35000050], ["0.29", 29], ["1.1", 110], ["19.99", 1999], ["5.", 500], [" 12 000 ", 1200000], ["0", 0], ["999,999,999.99", 99999999999]])("reads %s as whole kobo", (text, minor) => {
  expect(toMinor(text)).toBe(minor);
});
it.each(["", "abc", "-5", "1.234", "1.2.3", "1e5", "1,000,000,000.01", "9999999999"])("refuses %s", (text) => expect(toMinor(text)).toBeNull());
it("takes a higher limit where one is given, such as a company's expected pay", () => {
  expect(toMinor("10,000,000,000", 1_000_000_000_000)).toBe(1_000_000_000_000);
  expect(toMinor("10,000,000,000.01", 1_000_000_000_000)).toBeNull();
});
it("writes kobo back as input text without losing any", () => {
  expect(fromMinor(35000000)).toBe("350,000");
  expect(fromMinor(35000050)).toBe("350,000.50");
  expect(fromMinor(5)).toBe("0.05");
  for (const minor of [29, 110, 1999, 99999999999, 100000000000]) expect(toMinor(fromMinor(minor))).toBe(minor);
});
it("splits gross pay into whole kobo that always add up, with the remainder in basic", () => {
  const split = { basic: 5000, housing: 2000, transport: 2000, other: 1000 };
  expect(splitGross(35000000, split)).toEqual({ basic: 17500000, housing: 7000000, transport: 7000000, other: 3500000 });
  expect(splitGross(101, split)).toEqual({ basic: 51, housing: 20, transport: 20, other: 10 });
  for (const gross of [1, 7, 33333333, 99999999999]) expect(Object.values(splitGross(gross, { basic: 3333, housing: 3333, transport: 1667, other: 1667 })).reduce((sum, part) => sum + part, 0)).toBe(gross);
});
