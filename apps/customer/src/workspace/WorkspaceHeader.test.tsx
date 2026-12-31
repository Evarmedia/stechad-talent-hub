import { expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import WorkspaceHeader from "./WorkspaceHeader";

const state = vi.hoisted(() => ({ user: {} as Record<string, unknown> }));
vi.mock("../hooks/useAuthContext", () => ({ useAuthContext: () => ({ user: state.user, logout: vi.fn() }) }));
vi.mock("../components/OrganizationSwitcher", () => ({ default: () => null }));
vi.mock("../components/AssistantPanel", () => ({ default: () => null }));

it.each([["admin", true, "/admin/settings"], ["staff", true, "/dashboard/settings"], ["admin", false, "/settings"]])("opens My settings where the %s is (in HR: %s)", async (role, inHR, href) => {
  state.user = { role };
  render(<MemoryRouter><WorkspaceHeader assistant={inHR} /></MemoryRouter>);
  fireEvent.keyDown(screen.getByRole("button", { name: "Account menu" }), { key: "Enter" });
  expect(await screen.findByRole("menuitem", { name: "My settings" })).toHaveAttribute("href", href);
});
