import { expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import StaffHolidaysPage from "./Holidays";

const get = vi.hoisted(() => vi.fn());
vi.mock("@stechad/platform-client/apiService", () => ({ default: { get } }));
it("shows the year's holidays and the birthdays, with nothing to change", async () => {
  get.mockImplementation(async (path: string) => ({ data: path === "staff/birthdays" ? [{ id: "a", name: "Ada Obi", monthDay: "01-04", date: "2027-01-04", daysAway: 1 }] : [{ holiday_id: "n", name: "New Year's Day", date: "2027-01-01", type: "Public holiday", region: null }] }));
  render(<StaffHolidaysPage />);
  expect(await screen.findByRole("button", { name: "Friday 1 January, New Year's Day" })).toBeInTheDocument();
  expect(get).toHaveBeenCalledWith("staff/holidays", { all: true }); // the days gone by this year too
  expect(screen.getByText("Ada Obi")).toBeInTheDocument(); expect(screen.getByText("Tomorrow")).toBeInTheDocument(); expect(screen.queryByRole("button", { name: /Add|Edit|Delete/ })).not.toBeInTheDocument();
});
