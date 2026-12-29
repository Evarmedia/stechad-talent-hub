import type { InternalAxiosRequestConfig } from "axios";
import { expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import api from "@stechad/platform-client/apiService";
import WorkforceImport from "./WorkforceImport";

const auth = vi.hoisted(() => ({ permissions: ["manage_staff"] }));
vi.mock("../../../../hooks/useAuthContext", () => ({ useAuthContext: () => ({ activeOrganizationId: "a", user: { role: "admin", effective_permissions: auth.permissions } }) }));

type Body = Record<string, unknown>;
const values = (email: string, extra: Body = {}) => ({ email, first_name: "", last_name: "", role: "Staff", department: "", job_title: "", ...extra });
// A stand-in for the four import endpoints. `answer` decides each reply; every call is recorded.
const serve = (answer: (step: string, body: Body) => { status?: number; data: unknown }) => {
  const calls: { step: string; body: Body }[] = [];
  api.setToken("identity");
  api.api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    const step = String(config.url).split("/").pop()!, body = JSON.parse(config.data || "{}");
    calls.push({ step, body });
    const { status = 200, data } = answer(step, body);
    const response = { config, status, statusText: "OK", headers: {}, data: status === 200 ? { success: true, data } : { success: false, message: data } };
    if (status !== 200) throw Object.assign(new Error("Request failed"), { isAxiosError: true, config, response });
    return response;
  };
  return calls;
};
const show = () => render(<MemoryRouter><WorkforceImport /></MemoryRouter>);
const upload = (text: string, name = "staff.csv") => fireEvent.change(screen.getByLabelText(/choose a file/i), { target: { files: [new File([text], name, { type: "text/csv" })] } });

it("reads the file in the browser, matches columns, checks rows, sends in batches of 25 and records the totals", async () => {
  const emails = Array.from({ length: 30 }, (_, index) => `p${index}@x.co`);
  const calls = serve((step, body) => {
    if (step === "columns") return { data: { mapping: ["full_name", "email", ""], source: "ai" } };
    if (step === "check") return { data: {
      rows: [...emails.map(email => ({ status: "ready", reason: "", values: values(email, { department: "Ops" }), new_department: true })), { status: "skip", reason: "Already a member of this organization.", values: values("old@x.co") }],
      summary: { ready: 30, skip: 1, fix: 0, new_departments: ["Ops"] },
    } };
    if (step === "send") return { data: { rows: (body.rows as Body[]).map(row => ({ status: row.email === "p29@x.co" ? "failed" : "sent", reason: row.email === "p29@x.co" ? "Invitation email failed." : "", email: row.email })), departments_created: calls.filter(call => call.step === "send").length === 1 ? ["Ops"] : [] } };
    return { data: { recorded: true } };
  });
  show();
  upload(["Name,Work email,Notes", ...emails.map((email, index) => `Person ${index},${email},secret`), "Old Timer,old@x.co,"].join("\n"));

  const emailColumn = await screen.findByLabelText("Work email column") as HTMLSelectElement;
  // Only headers and 3 samples per column go to the server, never the whole file.
  expect(calls[0].body).toEqual({ columns: [{ header: "Name", samples: ["Person 0", "Person 1", "Person 2"] }, { header: "Work email", samples: ["p0@x.co", "p1@x.co", "p2@x.co"] }, { header: "Notes", samples: ["secret", "secret", "secret"] }] });
  expect(emailColumn.value).toBe("email");

  fireEvent.click(screen.getByRole("button", { name: "Check 31 rows" }));
  expect(await screen.findByText("Ready to invite")).toBeTruthy();
  // Unmapped columns are left out of the rows.
  expect((calls[1].body.rows as Body[])[0]).toEqual({ full_name: "Person 0", email: "p0@x.co" });
  expect(screen.getByText("Already a member of this organization.")).toBeTruthy();
  fireEvent.click(screen.getByRole("switch"));
  expect(screen.getByText(/invited without a department/)).toBeTruthy();

  fireEvent.click(screen.getByRole("button", { name: "Send 30 invitations" }));
  expect(await screen.findByText("Import finished")).toBeTruthy();
  const sends = calls.filter(call => call.step === "send");
  expect(sends.map(call => (call.body.rows as Body[]).length)).toEqual([25, 5]);
  expect(sends[0].body.create_departments).toBe(false);
  expect(calls.at(-1)).toEqual({ step: "finish", body: { totals: { rows: 31, sent: 29, skipped: 1, failed: 1, departments_created: 1 } } });
  expect(screen.getByText("Invitations sent").nextSibling?.textContent).toBe("29");
  expect(screen.getByRole("button", { name: /download rows not sent/i })).toBeTruthy();
});

it("lets a row be fixed inline and checked again, and needs an email column", async () => {
  let checks = 0;
  const calls = serve(step => {
    if (step === "columns") return { data: { mapping: ["", ""], source: "headers", note: "AI is turned off for your organization." } };
    checks += 1;
    return { data: checks === 1
      ? { rows: [{ status: "fix", reason: "\"ada@\" isn't a valid email address.", values: values("ada@") }], summary: { ready: 0, skip: 0, fix: 1, new_departments: [] } }
      : { rows: [{ status: "ready", reason: "", values: values("ada@x.co") }], summary: { ready: 1, skip: 0, fix: 0, new_departments: [] } } };
  });
  show();
  upload("Contact,Who\nada@,Ada");
  await screen.findByLabelText("Contact column");
  expect(screen.getByText("AI is turned off for your organization.")).toBeTruthy();
  expect((screen.getByRole("button", { name: "Check 1 row" }) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.change(screen.getByLabelText("Contact column"), { target: { value: "email" } });
  fireEvent.click(screen.getByRole("button", { name: "Check 1 row" }));

  const email = await screen.findByLabelText("Email");
  expect((screen.getByRole("button", { name: "Send 0 invitations" }) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.change(email, { target: { value: "ada@x.co" } });
  fireEvent.click(screen.getByRole("button", { name: "Check again" }));
  expect(await screen.findByRole("button", { name: "Send 1 invitation" })).toBeTruthy();
  expect((calls.at(-1)!.body.rows as Body[])[0].email).toBe("ada@x.co");
});

it("shows file problems before sending anything, and the server's refusal", async () => {
  const calls = serve(() => ({ status: 403, data: "You need the Manage staff permission to import people." }));
  show();
  upload("Email\n", "staff.csv");
  expect((await screen.findByRole("alert")).textContent).toMatch(/no people/);
  expect(calls).toHaveLength(0);
  upload("Email\nada@x.co");
  await waitFor(() => expect(screen.getByRole("alert").textContent).toBe("You need the Manage staff permission to import people."));
});

it("explains the permission instead of the import when the person can't manage staff", () => {
  auth.permissions = [];
  show();
  expect(screen.getByText(/You need the Manage staff permission/)).toBeTruthy();
  expect(screen.queryByLabelText(/choose a file/i)).toBeNull();
  auth.permissions = ["manage_staff"];
});
