import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import StaffHolidaysPage from "./Holidays";

const get = vi.hoisted(() => vi.fn());
vi.mock("@stechad/platform-client/apiService", () => ({ default: { get } }));
// The folded calendar names the next holiday, so the day is fixed.
beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-01-01T09:00:00Z") }); });
afterEach(() => { vi.useRealTimers(); });
it("shows the year's holidays and the birthdays, with nothing to change", async () => {
  get.mockImplementation(async (path: string) => ({ data: path === "staff/birthdays" ? [{ id: "a", name: "Ada Obi", monthDay: "01-04", date: "2027-01-04", daysAway: 1 }] : [{ holiday_id: "n", name: "New Year's Day", date: "2027-01-01", type: "Public holiday", region: null }] }));
  render(<StaffHolidaysPage />);
  expect(await screen.findByRole("button", { name: "Friday 1 January, New Year's Day" })).toBeInTheDocument();
  expect(get).toHaveBeenCalledWith("staff/holidays", { all: true }); // the days gone by this year too
  expect(screen.getByText("Ada Obi")).toBeInTheDocument(); expect(screen.getByText("Tomorrow")).toBeInTheDocument(); expect(screen.queryByRole("button", { name: /Add|Edit|Delete/ })).not.toBeInTheDocument();
  // Each card folds by itself, down to its heading and one line.
  const fold = (name: string) => screen.getByRole("button", { name });
  fireEvent.click(fold("Holiday calendar")); expect(fold("Holiday calendar")).toHaveAttribute("aria-expanded", "false"); expect(screen.getByRole("heading", { name: "Holidays in 2027" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Friday 1 January, New Year's Day" })).not.toBeInTheDocument(); expect(screen.queryByRole("button", { name: "Next year" })).not.toBeInTheDocument();
  expect(screen.getByText("New Year's Day")).toBeInTheDocument(); expect(screen.getByText("Ada Obi")).toBeInTheDocument();
  fireEvent.click(fold("Upcoming birthdays")); expect(screen.queryByText("Ada Obi")).not.toBeInTheDocument(); expect(screen.getByText("1 in the next 60 days")).toBeInTheDocument();
  fireEvent.click(fold("Holiday calendar")); expect(screen.getByRole("button", { name: "Friday 1 January, New Year's Day" })).toBeInTheDocument();
});
