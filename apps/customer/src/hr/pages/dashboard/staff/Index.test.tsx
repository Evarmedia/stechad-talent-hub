import { beforeEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import StaffDashboard from "./Index";

const state = vi.hoisted(() => ({ user: {} as Record<string, unknown>, home: {} as Record<string, unknown>, get: vi.fn(), post: vi.fn(), toast: vi.fn(), payslips: false }));
vi.mock("../../../../hooks/useAuthContext", () => ({ useAuthContext: () => ({ user: state.user }) }));
vi.mock("../../../hooks/usePayroll", () => ({ useHasPayslips: () => state.payslips }));
vi.mock("@stechad/ui/hooks/use-toast", () => ({ useToast: () => ({ toast: state.toast }) }));
vi.mock("@stechad/platform-client/apiService", () => ({ default: { get: state.get, post: state.post } }));

// Wednesday 30 December 2026.
const today = "2026-12-30";
const day = (date: string, extra = {}) => ({ id: date, date, clockIn: "08:40 AM", clockInAt: `${date}T07:40:00Z`, clockOut: "05:00 PM", workLog: "", status: "Completed", punctuality: "early", isOpen: false, workedMinutes: 500, workedDuration: "8h 20m", ...extra });
const open = { ...day(today), clockIn: "09:20 AM", clockOut: null, status: "Present", punctuality: "late", isOpen: true, workedMinutes: null, workedDuration: null };
const home = (now: unknown = null) => ({
  summary: { kpiScore: "80%", expenseTotals: [{ currency: "NGN", claims: 1, amount: 5000, approved: 5000 }] },
  attendance: [...(now ? [now] : []), day("2026-12-29")], attendanceSummary: { attendanceRate: 86, daysLogged: 19, expectedDays: 22, today: now },
  leave: [{ id: "l", type: "Annual leave", startDate: "2026-12-31", endDate: "2026-12-31", status: "Approved", feedback: "", createdAt: "2026-12-20T10:00:00Z" }], leaveBalance: { allowance: 20, used: 5, remaining: 15 },
  expenses: [{ id: "e", category: "Travel", amount: 5000, currency: "NGN", date: "2026-12-22", status: "Rejected", feedback: "No receipt", receiptName: null, receiptUrl: null, createdAt: "2026-12-23T10:00:00Z" }],
  kpis: [{ id: "k", title: "Response time", currentPeriod: { label: "Q4 2026" }, currentAppraisal: { overallScore: 80 }, latestScore: 80 }],
  holidays: [{ holiday_id: "h0", name: "Boxing Day", date: "2026-12-28", type: "Public holiday", region: null }, { holiday_id: "h1", name: "New Year", date: "2027-01-01", type: "Public holiday", region: null }],
  user: { name: "Ada Obi", today },
});
const show = () => render(<MemoryRouter><StaffDashboard /></MemoryRouter>);
beforeEach(() => {
  vi.clearAllMocks(); state.payslips = false; state.user = { role: "staff", location_sharing_enabled: false }; state.home = home(); state.post.mockResolvedValue({});
  state.get.mockImplementation(async (path: string) => ({ data: path === "payroll/me/payslips" ? [{ id: "p", period: "2026-11", net_minor: 24578800, paid_at: "2026-11-27T09:00:00Z" }] : state.home }));
});

it("shows the figures, requests with their reason, the week and upcoming holidays", async () => {
  show();
  expect(await screen.findByRole("heading", { name: "Welcome, Ada" })).toBeInTheDocument();
  expect(screen.getByText(/^Wednesday,? 30 December 2026$/)).toBeInTheDocument();
  for (const text of ["86%", "19 of 22 working days", "15 days", "5 of 20 used", "1 of 1 KPI scored", "No receipt"]) expect(screen.getByText(text)).toBeInTheDocument();
  const week = screen.getByRole("heading", { name: "This week" }).closest(".flex-col") as HTMLElement;
  expect(within(week).getAllByRole("listitem").map((row) => row.textContent)).toEqual(["MonHoliday", "Tue8h 20m", "WedNot yet", "ThuOn leave", "FriHoliday"]);
  expect(screen.getByText("New Year")).toBeInTheDocument(); expect(screen.queryByText("Boxing Day")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /^Expense/ }));
  expect(screen.queryByText(/^Annual leave/)).not.toBeInTheDocument(); expect(screen.getByText(/^Travel/)).toBeInTheDocument();
  expect(state.get).not.toHaveBeenCalledWith("payroll/me/payslips", expect.anything()); // not on the payroll: nothing about pay is asked for
});
it("lists the six latest requests by when they were sent, and calls a claim without a receipt verified", async () => {
  const claim = (id: string, createdAt: string, extra = {}) => ({ id, category: id, amount: 10, currency: "NGN", date: "2026-10-01", status: "Pending", feedback: "", receiptName: null, receiptUrl: null, createdAt, ...extra });
  state.home = { ...home(), expenses: [claim("Newest", "2026-12-29T10:00:00Z", { status: "Receipt Verified" }), claim("Scanned", "2026-12-28T10:00:00Z", { status: "Receipt Verified", receiptName: "taxi.pdf" }), ...["C", "D", "E", "F"].map((id, i) => claim(id, `2026-12-0${5 - i}T10:00:00Z`))] };
  show();
  const list = (await screen.findByText(/^Newest/)).closest("ul") as HTMLElement;
  expect(within(list).getAllByRole("listitem").map((row) => row.textContent?.split(",")[0])).toEqual(["Newest", "Scanned", "Annual leave", "C", "D", "E"]);
  expect(within(list).getByText("Claim verified")).toBeInTheDocument(); expect(within(list).getByText("Receipt verified")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "All 6" })).toBeInTheDocument();
});
it("clocks in without a location unless it is shared, then shows how the arrival was marked", async () => {
  const where = vi.fn((found: (position: unknown) => void) => found({ coords: { latitude: 6.5, longitude: 3.4, accuracy: 10 } }));
  Object.defineProperty(navigator, "geolocation", { configurable: true, value: { getCurrentPosition: where } });
  const view = show();
  state.post.mockImplementation(async () => { state.home = home(open); });
  fireEvent.click(await screen.findByRole("button", { name: "Clock in" }));
  expect(await screen.findByText("Clocked in since 09:20 AM")).toBeInTheDocument(); expect(screen.getByText("Late")).toBeInTheDocument();
  expect(state.post).toHaveBeenCalledWith("staff/attendance/clock-in", {}); expect(where).not.toHaveBeenCalled();
  view.unmount(); state.user = { ...state.user, location_sharing_enabled: true, browser_location_country: "Nigeria" }; show();
  expect(await screen.findByText(/Location shared: Nigeria/)).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Change location sharing" })).toHaveAttribute("href", "/dashboard/staff/profile");
  const out = screen.getByRole("button", { name: "Clock out" }); expect(out).toBeDisabled();
  fireEvent.change(screen.getByLabelText("What did you complete today?"), { target: { value: " Stock count " } }); fireEvent.click(out);
  await waitFor(() => expect(state.post).toHaveBeenLastCalledWith("staff/attendance/clock-out", { work_log: "Stock count", latitude: 6.5, longitude: 3.4, accuracy: 10 }));
});
it("keeps the work summary when clocking out fails", async () => {
  state.home = home(open); show(); state.post.mockRejectedValue(new Error("No connection"));
  const box = await screen.findByLabelText("What did you complete today?");
  fireEvent.change(box, { target: { value: "Stock count" } }); fireEvent.click(screen.getByRole("button", { name: "Clock out" }));
  await waitFor(() => expect(state.toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Clock-out failed", description: "No connection" }))); expect(box).toHaveValue("Stock count");
});
it("names the latest payslip's month and payment date but never the amount", async () => {
  state.payslips = true; show();
  expect(await screen.findByText("November 2026")).toBeInTheDocument(); expect(screen.getByText("Paid 27 Nov")).toBeInTheDocument();
  expect(document.body.textContent).not.toMatch(/245,?788/);
});
it("tells a new person what will appear, and says so when nothing loads", async () => {
  state.home = { ...home(), summary: { kpiScore: "Not scored", expenseTotals: [] }, attendance: [], leave: [], expenses: [], kpis: [], holidays: [] };
  const view = show();
  for (const text of ["None yet", "No KPIs assigned yet", "No holidays coming up.", /you send appear here/]) expect(await screen.findByText(text)).toBeInTheDocument();
  view.unmount(); state.get.mockRejectedValue(new Error("Server is down")); show();
  expect(await screen.findByText(/Server is down/)).toBeInTheDocument();
});
