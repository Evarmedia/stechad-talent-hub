import { expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import PMDashboard from "./pm/Index";
import ProjectManagers from "./admin/ProjectManagers";

const state = vi.hoisted(() => ({ user: {} as Record<string, unknown> }));
vi.mock("../../../hooks/useAuthContext", () => ({ useAuthContext: () => ({ user: state.user }) }));
vi.mock("../../hooks/useDataContext", () => ({ useDataContext: () => ({ loading: false, projectManagers: [], projects: [], pmDashboardData: { statistics: {}, recentJobs: [], activeProjects: [] } }) }));
vi.mock("./pm/AttendanceWidget", () => ({ default: () => null }));

it("heads the manager's dashboard with their role's current name", () => {
  state.user = { role: "project_manager", role_details: { name: "Team Lead" } };
  render(<MemoryRouter><PMDashboard /></MemoryRouter>);
  expect(screen.getByRole("heading", { name: "Team Lead Dashboard" })).toBeInTheDocument();
});
it("names the admin's managers page and its invitation after the role", () => {
  state.user = { role: "admin", role_names: { project_manager: "Team Lead" } };
  render(<MemoryRouter><ProjectManagers /></MemoryRouter>);
  expect(screen.getByRole("heading", { name: "Team Leads" })).toBeInTheDocument(); expect(screen.getByText("Team Leads List (0)")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Invite Team Lead" }));
  expect(screen.getByRole("heading", { name: "Add Team Lead" })).toBeInTheDocument();
});
