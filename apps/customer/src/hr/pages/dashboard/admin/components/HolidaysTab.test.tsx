import { beforeEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import HolidaysTab from "./HolidaysTab";

const api = vi.hoisted(() => ({ post: vi.fn(), put: vi.fn(), delete: vi.fn() }));
vi.mock("@stechad/platform-client/apiService", () => ({ default: api }));
const holidays = [
  { holiday_id: "eid", name: "Eid-el-Fitr", date: "2027-03-10", type: "Public holiday", region: null, expected: true, public_holiday_id: "p" },
  { holiday_id: "extra", name: "Eid lunch", date: "2027-03-10", type: "Optional", region: null },
  { holiday_id: "own", name: "Eko day", date: "2027-05-03", type: "Regional", region: "Lagos" },
];
const changed = vi.fn(async () => {}), click = (name: string) => fireEvent.click(screen.getByRole("button", { name })), type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
beforeEach(() => { vi.clearAllMocks(); Object.values(api).forEach((call) => call.mockResolvedValue({})); render(<HolidaysTab holidays={holidays} onChanged={changed} />); });

it("adds a holiday, but not without a name and date", async () => {
  click("Add holiday"); const save = "Add and notify everyone";
  click(save); expect(screen.getByRole("alert")).toHaveTextContent("Enter a name."); type("Name", " Founders day ");
  click(save); expect(screen.getByRole("alert")).toHaveTextContent("Choose a date."); expect(api.post).not.toHaveBeenCalled();
  type("Date", "2027-07-05"); type("Type", "Optional"); click(save);
  await waitFor(() => expect(changed).toHaveBeenCalled()); expect(api.post).toHaveBeenCalledWith("admin/holidays", { name: "Founders day", date: "2027-07-05", type: "Optional", region: "" });
});
it("says what editing a filled-in day means, and keeps the form when saving fails", async () => {
  click("Edit Eid-el-Fitr"); expect(screen.getByRole("alertdialog")).toHaveTextContent("STECHAD's corrections to it no longer reach your calendar");
  api.put.mockRejectedValueOnce(new Error("No connection")); type("Date", "2027-03-09"); click("Save changes");
  expect(await screen.findByRole("alert")).toHaveTextContent("No connection"); expect(screen.getByLabelText("Date")).toHaveValue("2027-03-09"); click("Save changes");
  await waitFor(() => expect(changed).toHaveBeenCalled()); expect(api.put).toHaveBeenLastCalledWith("admin/holidays", "eid", { date: "2027-03-09" });
});
it("says when another holiday keeps the day off", () => {
  click("Delete Eid lunch"); expect(screen.getByRole("alertdialog")).toHaveTextContent("stays a day off for Eid-el-Fitr"); fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Cancel" }));
  click("Delete Eid-el-Fitr"); expect(screen.getByRole("alertdialog")).toHaveTextContent("becomes a normal day again, and arrivals on it");
});
it("asks before deleting", async () => {
  expect(screen.getByText("Regional, Lagos")).toBeInTheDocument();
  click("Delete Eko day"); const dialog = screen.getByRole("alertdialog"); expect(dialog).not.toHaveTextContent("arrivals"); expect(api.delete).not.toHaveBeenCalled();
  fireEvent.click(within(dialog).getByRole("button", { name: "Delete holiday" })); await waitFor(() => expect(api.delete).toHaveBeenCalledWith("admin/holidays", "own"));
});
