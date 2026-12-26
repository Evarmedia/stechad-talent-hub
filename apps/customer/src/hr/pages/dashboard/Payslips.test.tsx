import { beforeEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import api from "@stechad/platform-client/apiService";
import Payslips from "./Payslips";

const saveFile = vi.hoisted(() => vi.fn());
vi.mock("../../lib/saveFile", () => ({ saveFile }));
let rows: unknown[], sent: { url?: string; headers: Record<string, unknown> }[], failing: boolean;
beforeEach(() => {
  api.setToken("staff"); api.setOrganization("a"); saveFile.mockClear(); sent = []; failing = false;
  rows = [{ id: "p2", period: "2026-12", gross_minor: 30000000, net_minor: 24578800, paid_outside: false, paid_at: "2026-12-28T09:00:00Z" }, { id: "p1", period: "2026-11", gross_minor: 30000000, net_minor: 0, paid_outside: true, paid_at: null }];
  api.api.defaults.adapter = async config => {
    sent.push({ url: config.url, headers: { ...config.headers } });
    if (failing) throw { config, response: { status: 500, data: { message: "Server unavailable" } } };
    return { config, data: config.responseType === "blob" ? new Blob(["%PDF"]) : { success: true, data: rows }, status: 200, statusText: "OK", headers: {} };
  };
});
it("lists the person's own payslips with what they took home and how it was paid", async () => {
  render(<Payslips />);
  const items = within(await screen.findByRole("list", { name: "Your payslips" })).getAllByRole("listitem");
  expect(items[0]).toHaveTextContent(/December 2026Paid into your bank account, .*Take-home pay₦245,788.00/); expect(items[1]).toHaveTextContent(/November 2026Paid by your organization, outside StechadTake-home pay₦0.00/);
  expect(sent.map(request => request.url)).toEqual(["/payroll/me/payslips"]);
  fireEvent.click(within(items[0]).getByRole("button", { name: "Download PDF of your December 2026 payslip" }));
  await waitFor(() => expect(saveFile).toHaveBeenCalledWith(expect.any(Blob), "Payslip December 2026.pdf"));
  expect(sent[1]).toMatchObject({ url: "/payroll/me/payslips/p2/pdf", headers: { Authorization: "Bearer staff", "X-Organization-Id": "a" } });
});
it("says when there are none yet", async () => { rows = []; render(<Payslips />); expect(await screen.findByText(/No payslips yet/)).toBeInTheDocument(); });
it("offers another try when they can't be loaded", async () => {
  failing = true; render(<Payslips />); expect(await screen.findByRole("alert")).toHaveTextContent("Server unavailable");
  failing = false; fireEvent.click(screen.getByRole("button", { name: "Try again" })); expect(await screen.findByRole("list", { name: "Your payslips" })).toBeInTheDocument();
});
