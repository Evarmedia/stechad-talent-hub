import { beforeEach, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { usePayroll } from "../hooks/usePayroll";
import PayrollProvider from "./PayrollProvider";

const state = vi.hoisted(() => ({ user: null as null | { role: string | null }, get: vi.fn() }));
vi.mock("../../hooks/useAuthContext", () => ({ useAuthContext: () => ({ user: state.user }) }));
vi.mock("@stechad/platform-client/apiService", () => ({ default: { get: state.get } }));
const Reader = ({ name }: { name: string }) => <p>{name}: {usePayroll().data?.enabled ? "on" : "unknown"}</p>;
beforeEach(() => { vi.clearAllMocks(); state.get.mockResolvedValue({ data: { enabled: true, included: true } }); });

it("asks once for everyone who reads the status", async () => {
  state.user = { role: "staff" };
  render(<PayrollProvider><Reader name="Menu" /><Reader name="Profile" /></PayrollProvider>);
  expect(await screen.findByText("Menu: on")).toBeInTheDocument();
  expect(screen.getByText("Profile: on")).toBeInTheDocument();
  expect(state.get.mock.calls.map(([path]) => path)).toEqual(["payroll/status"]);
});
it.each([null, { role: null }, { role: "talent" }])("asks nothing for %o", async (user) => {
  state.user = user;
  render(<PayrollProvider><Reader name="Menu" /></PayrollProvider>);
  await waitFor(() => expect(screen.getByText("Menu: unknown")).toBeInTheDocument());
  expect(state.get).not.toHaveBeenCalled();
});
