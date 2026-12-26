import { expect, it } from "vitest";
import { lastDayPassed, monthName, offeredMonth, payMonths } from "./payMonths";

const now = new Date("2026-12-26T09:00:00Z");
it("names a month and lists the ones a payroll can start for, next month first", () => {
  expect(monthName("2026-12")).toBe("December 2026");
  const months = payMonths(now);
  expect(months.slice(0, 2)).toEqual(["2027-01", "2026-12"]); expect(months.at(-1)).toBe("2026-01"); expect(months).toHaveLength(13);
});
it("turns the month at midnight in Lagos, wherever the device is", () => {
  expect(payMonths(new Date("2026-11-30T22:59:00Z"))[1]).toBe("2026-11");
  expect(payMonths(new Date("2026-11-30T23:00:00Z"))[1]).toBe("2026-12");
});
it("counts a last day as passed only once its month is over", () => {
  expect(lastDayPassed("2026-11-30", now)).toBe(true); expect(lastDayPassed("2026-12-01", now)).toBe(false);
  expect(lastDayPassed("2026-11-30", new Date("2026-11-30T22:59:00Z"))).toBe(false); expect(lastDayPassed("2026-11-30", new Date("2026-11-30T23:00:00Z"))).toBe(true);
  expect(lastDayPassed(null, now)).toBe(false);
});
it.each([
  ["this month when there is none yet", [], "2026-12"],
  ["the month after the latest", ["2026-10", "2026-11"], "2026-12"],
  ["next month when this one is done", ["2026-12", "2026-11"], "2027-01"],
  ["last month when it was missed", ["2026-10"], "2026-11"],
  ["this month after a long gap", ["2026-03"], "2026-12"],
  ["a free month when next month is already there", ["2027-01"], "2026-12"],
  ["nothing when every month has one", payMonths(now), ""],
])("offers %s", (_, taken, month) => { expect(offeredMonth(taken, now)).toBe(month); });
