import { beforeEach, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import TalentDashboard from "./Index";

const state = vi.hoisted(() => ({ home: {} as unknown, get: vi.fn() }));
vi.mock("../../../../hooks/useAuthContext", () => ({ useAuthContext: () => ({ user: { role: "talent" } }) }));
vi.mock("@stechad/platform-client/apiService", () => ({ default: { get: state.get } }));

const home = {
  user: { name: "Tunde Bakare", today: "2026-12-30" },
  recruitment: {
    applications: { stages: { pending: 2, in_progress: 1, accepted: 0, rejected: 1 }, over_time: [{ from: "2026-11-01", count: 0 }, { from: "2026-12-01", count: 4 }], latest: [{ id: "a", job_title: "Electrician", status: "shortlisted", at: "2026-12-29T10:00:00Z" }] },
    interviews: { count: 1, next: [{ id: "i", candidate: "Tunde Bakare", job_title: "Plumber", at: "2027-01-04T09:00:00Z", duration: 45, link: "https://meet.example.test/x" }] },
  },
  projects: { active: 0, overdue: 0, completed: 0, list: [] },
  invoices: { paid: [{ currency: "NGN", amount: 250000 }, { currency: "USD", amount: 40 }], waiting: 2, disputed: 1 },
  profile: { skills: ["Wiring"], availability: "busy", missing: ["CV", "Phone number"] },
};
const show = () => render(<MemoryRouter><TalentDashboard /></MemoryRouter>);
beforeEach(() => { vi.clearAllMocks(); state.home = home; state.get.mockImplementation(async () => { if (state.home instanceof Error) throw state.home; return { data: state.home }; }); });

it("shows a talent where their applications, interviews, invoices and profile stand", async () => {
  show(); expect(await screen.findByRole("heading", { name: "Welcome, Tunde" })).toBeInTheDocument();
  for (const [name, href] of [["Browse jobs", "jobs"], ["Submit invoice", "invoices"], ["Invoices paid", "invoices"], ["Profile", "profile"]]) expect(screen.getByRole("link", { name })).toHaveAttribute("href", `/dashboard/talent/${href}`);
  for (const text of ["2 waiting for review", "₦250,000 · $40", "2 waiting, 1 disputed", "December 2026: 4 applications", "Shortlisted", "Nothing running", "Busy", "Wiring", "CV, Phone number"]) expect(screen.getByText(text)).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /^Join the meeting: Plumber/ })).toHaveAttribute("href", "https://meet.example.test/x");
  expect(screen.queryByRole("button", { name: "Clock in" })).not.toBeInTheDocument();
});
it("reads well for someone who has just joined, and without recruitment in the plan", async () => {
  state.home = { ...home, recruitment: { applications: { stages: { pending: 0, in_progress: 0, accepted: 0, rejected: 0 }, over_time: [{ from: "2026-12-01", count: 0 }], latest: [] }, interviews: { count: 0, next: [] } }, invoices: { paid: [], waiting: 0, disputed: 0 }, profile: { skills: [], availability: null, missing: [] } };
  const view = show();
  for (const text of ["No applications yet.", "None in the last 6 months.", "None scheduled", "None yet", "None waiting", "None added yet", "Nothing, your profile is complete"]) expect(await screen.findByText(text)).toBeInTheDocument();
  view.unmount(); state.home = { ...home, recruitment: null, projects: null }; show();
  expect(await screen.findByText("Invoices paid")).toBeInTheDocument(); expect(screen.queryByRole("link", { name: "Browse jobs" })).not.toBeInTheDocument(); expect(screen.queryByText("Upcoming interviews")).not.toBeInTheDocument();
});
it("says when it can't be loaded", async () => { state.home = new Error("Server unavailable"); show(); expect(await screen.findByRole("alert")).toHaveTextContent("Server unavailable"); });
