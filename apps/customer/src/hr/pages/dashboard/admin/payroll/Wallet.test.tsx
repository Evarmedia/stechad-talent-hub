import { beforeEach, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import api from "@stechad/platform-client/apiService";
import { notify } from "@stechad/ui/sonner";
import { PayrollContext, type PayrollStatus } from "../../../../hooks/usePayroll";
import Payroll from "./Payroll";
import PayrollWallet from "./Wallet";
import type { PayrollWallet as Wallet } from "./WalletDetails";
import type { WalletApplication } from "./walletApplication";

const documents: WalletApplication["documents"] = [{ id: "d1", kind: "cac_certificate", type: "application/pdf", size_bytes: 1258291, uploaded_at: "2026-12-23T09:00:00Z" }, { id: "d2", kind: "proof_of_address", type: "image/png", size_bytes: 204800, uploaded_at: "2026-12-23T09:00:00Z" }, { id: "d3", kind: "director_id", type: "image/jpeg", size_bytes: 204800, uploaded_at: "2026-12-23T09:00:00Z" }];
const empty: WalletApplication = {
  status: "draft", revision: 0, company: { legal_name: null, rc_number: null, tin: null, address: null, expected_payroll_minor: null },
  director: { first_name: null, last_name: null, phone: null, email: null, date_of_birth: null, bvn: { set: false, last4: null }, nin: { set: false, last4: null }, consent: false }, withdrawal_account: null, documents: [],
  missing: ["legal_name", "rc_number", "tin", "address", "expected_payroll_minor", "first_name", "last_name", "phone", "email", "date_of_birth", "bvn", "nin", "consent", "withdrawal_account", "cac_certificate", "proof_of_address", "director_id"],
  submitted_at: null, submitted_by: null, decided_at: null, rejection_reason: null, terms_version: 1, can_submit: true, paid_plan: true,
};
const complete: WalletApplication = {
  ...empty, revision: 5, company: { legal_name: "Lantern Foods Limited", rc_number: "RC1234567", tin: "12345678-0001", address: "4 Marina Road", expected_payroll_minor: 450000000 },
  director: { first_name: "Ada", last_name: "Obi", phone: "08030000000", email: "ada@lantern.example", date_of_birth: "1985-01-31", bvn: { set: true, last4: "4321" }, nin: { set: true, last4: "8765" }, consent: true },
  withdrawal_account: { bank_code: "058", bank_name: "GTBank", account_number: "0123456789", account_name: "LANTERN FOODS LTD" }, documents, missing: [],
};
const opened: Wallet = {
  status: "active", opened_at: "2026-12-22T09:00:00Z", frozen_at: null, account: { bank_name: "Fairmoney MFB", account_number: "5012344471" }, tier: "TIER_3", live: true, balance_minor: 12050000,
  spending: { restricted: false, limit_minor: 30000000, explanation: "Keep no more than ₦300,000 in this wallet. Above that, FairsurePay stops payments from it." }, deposit_charge: { rate_bp: 100, cap_minor: 30000 },
  withdrawal_account: { bank_name: "GTBank", account_number: "0123456789", account_name: "LANTERN FOODS LTD" },
  transactions: [{ id: "t1", type: "deposit", status: "successful", amount_minor: 10000000, charge_minor: 30000, balance_after_minor: 9970000, narration: "December pay", created_at: "2026-12-22T09:00:00Z" }], total: 1,
};
type Call = { url: string; method: string; body: Record<string, unknown>; params: Record<string, unknown>; file?: FormData; progress?: (event: object) => void };
let calls: Call[], application: WalletApplication, wallet: Wallet, fail: (call: Call) => { status: number; code: string; message: string } | undefined, before: (call: Call) => Promise<void> | void;
const reloadStatus = vi.fn(), access: PayrollStatus = { enabled: true, included: true, can_prepare: true, can_approve: true, is_payee: true, wallet: null };
beforeEach(() => {
  api.setToken("payroll"); api.setOrganization("a"); reloadStatus.mockClear();
  calls = []; application = structuredClone(empty); wallet = opened; fail = () => undefined; before = () => {};
  api.api.defaults.adapter = async config => {
    const form = config.data instanceof FormData ? config.data : undefined;
    const call: Call = { url: (config.url || "").replace(/^\/+/, ""), method: config.method || "get", body: config.data && !form ? JSON.parse(config.data) : {}, params: config.params || {}, file: form, progress: config.onUploadProgress as Call["progress"] };
    calls.push(call); await before(call);
    const refused = fail(call);
    if (refused) throw { config, response: { status: refused.status, data: { success: false, code: refused.code, message: refused.message } } };
    const next = (change: Partial<WalletApplication>) => (application = { ...application, ...change, revision: application.revision + 1 });
    const digits = (sent: unknown, now: { set: boolean; last4: string | null }) => typeof sent === "string" ? { set: Boolean(sent), last4: sent.slice(-4) || null } : now;
    const data = call.url === "payroll/wallet" ? wallet : call.url === "payroll/withdrawals" ? { withdrawals: [], total: 0 } : call.url === "payroll/banks" ? [{ code: "058", name: "GTBank" }] : call.url === "payroll/bank-lookup" ? { account_name: "LANTERN FOODS LTD" }
      : call.url === "payroll/application/withdrawal-account" ? next({ withdrawal_account: complete.withdrawal_account }) : call.url === "payroll/application/submit" ? next({ status: "submitted", submitted_at: "2026-12-24T09:00:00Z", submitted_by: "Ada Obi" })
        : call.url === "payroll/application/reopen" ? next({ status: "draft" }) : form ? next({ documents: [...application.documents.filter(item => item.kind !== form.get("kind")), { ...documents[0], kind: form.get("kind") as "cac_certificate", id: `n${application.revision}`, size_bytes: (form.get("file") as File).size }] })
          : call.method === "delete" ? next({ documents: application.documents.filter(item => !call.url.endsWith(item.id)) })
            : call.method === "put" ? next({ company: call.body.company as WalletApplication["company"], director: { ...call.body.director as WalletApplication["director"], bvn: digits((call.body.director as Record<string, unknown>).bvn, application.director.bvn), nin: digits((call.body.director as Record<string, unknown>).nin, application.director.nin) } }) : application;
    return { config, data: { success: true, data: structuredClone(data) }, status: 200, statusText: "OK", headers: {} };
  };
});
const page = (status: Partial<PayrollStatus> = {}, path = "wallet") => <MemoryRouter initialEntries={[`/admin/payroll/${path}`]}><PayrollContext.Provider value={{ data: { ...access, ...status }, loading: false, error: "", reload: reloadStatus }}>
  <Routes><Route path="/admin/payroll" element={<Payroll />}><Route path="wallet" element={<PayrollWallet />} /><Route path="people" element={<p>People</p>} /></Route></Routes>
</PayrollContext.Provider></MemoryRouter>;
const show = (status: Partial<PayrollStatus> = {}, path?: string) => render(page(status, path));
const type = (label: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const press = (name: string | RegExp) => { const button = screen.getByRole("button", { name }); button.focus(); fireEvent.click(button); };
const heading = (name: string | RegExp) => screen.findByRole("heading", { name });
const step = (name: RegExp) => within(screen.getByRole("navigation", { name: "Application steps" })).getByRole("button", { name });
// Whether the browser would ask before closing the tab.
const warnsOnClose = () => { const event = new Event("beforeunload", { cancelable: true }); window.dispatchEvent(event); return event.defaultPrevented; };
const upload = (label: RegExp, name = "new.pdf") => fireEvent.change(screen.getByLabelText(label), { target: { files: [new File(["new"], name, { type: "application/pdf" })] } });
const sent = (method: string, url = "") => calls.filter(call => call.method === method && call.url.includes(url));

// ---- Who gets in ----
it("lets a Free organization fill in the draft and leads there from the closed pages", async () => {
  application = { ...structuredClone(complete), paid_plan: false };
  show({ included: false }); await heading("Review and submit");
  expect(screen.queryByRole("navigation", { name: "Payroll" })).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Submit application" })).toBeDisabled(); expect(screen.getByRole("button", { name: "Submit application" })).toHaveAccessibleDescription(/needs a paid plan that includes payroll/);
  expect(screen.getByRole("link", { name: "Billing" })).toHaveAttribute("href", "/organization/billing");
});
it("points the closed pages to what still works", () => {
  const first = show({ included: false }, "people");
  expect(screen.getByRole("link", { name: "Fill in the wallet application" })).toHaveAttribute("href", "/admin/payroll/wallet"); first.unmount();
  show({ enabled: false, wallet: { status: "active" } }, "people");
  expect(screen.getByRole("link", { name: "Open your wallet" })).toHaveAttribute("href", "/admin/payroll/wallet"); expect(calls).toEqual([]);
});
it("asks people who only approve for no application, but checks again whether the wallet is open", () => {
  const view = show({ can_prepare: false });
  expect(screen.getByRole("heading", { name: "No wallet yet" })).toBeInTheDocument(); expect(calls).toEqual([]); expect(reloadStatus).toHaveBeenCalledTimes(1);
  view.rerender(page({ can_prepare: false })); expect(reloadStatus).toHaveBeenCalledTimes(1);
});
it("retries when the application can't be loaded", async () => {
  fail = () => ({ status: 500, code: "SERVER_ERROR", message: "Server unavailable" }); show();
  expect(await screen.findByRole("alert")).toHaveTextContent("Server unavailable");
  fail = () => undefined; press("Try again"); expect(await heading("Apply for a payroll wallet")).toBeInTheDocument();
});

// ---- Filling it in ----
it("saves the company in kobo and moves on", async () => {
  show(); await heading("Company");
  type("Legal name", " Lantern Foods Limited "); type("RC number", "RC1234567"); type("Tax ID (TIN)", "12345678-0001"); type("Company address", "4 Marina Road"); type(/^Expected pay a month/, "4,500,000");
  expect(step(/^Company/)).toHaveAccessibleName(/Not saved/); press("Save and continue");
  await waitFor(() => expect(screen.getByRole("heading", { name: "Director" })).toHaveFocus());
  expect(sent("put")[0].body).toMatchObject({ revision: 0, company: { legal_name: "Lantern Foods Limited", rc_number: "RC1234567", tin: "12345678-0001", address: "4 Marina Road", expected_payroll_minor: 450000000 }, director: { bvn: null, nin: null } });
});
it("carries on where it was left", async () => {
  application.missing = application.missing.slice(5); show();
  expect(await heading("Director")).toBeVisible(); expect(step(/^Company/)).toHaveAccessibleName(/Done/); expect(step(/^Director/)).toHaveAttribute("aria-current", "step");
});
it("checks what is typed before saving and goes to the first problem", async () => {
  application = { ...structuredClone(complete), missing: ["phone"], director: { ...complete.director, bvn: { set: false, last4: null } } }; show(); await heading("Director");
  type("Phone number", "0803"); type("Email", "ada"); type("Date of birth", `${new Date().getFullYear() - 10}-01-01`); type("BVN", "123"); press("Save and continue");
  expect(screen.getByLabelText("Phone number")).toHaveFocus(); expect(screen.getByLabelText("Phone number")).toHaveAccessibleDescription(/Enter 11 digits/);
  expect(screen.getByLabelText("Email")).toHaveAccessibleDescription(/Enter an email address/); expect(screen.getByLabelText("Date of birth")).toHaveAccessibleDescription(/at least 18/); expect(screen.getByLabelText("BVN")).toHaveAccessibleDescription(/11 digits/);
  type("Phone number", "+234 803 000 0000"); type("Email", "ada@lantern.example"); type("BVN", "22212345678");
  // 31 February reaches the page as empty, with badInput set.
  type("Date of birth", ""); Object.defineProperty(screen.getByLabelText("Date of birth"), "validity", { value: { badInput: true }, configurable: true }); press("Save and continue");
  expect(screen.getByLabelText("Date of birth")).toHaveAccessibleDescription(/isn't a real date/); expect(sent("put")).toEqual([]);
  Object.defineProperty(screen.getByLabelText("Date of birth"), "validity", { value: { badInput: false }, configurable: true }); type("Date of birth", "1985-01-31"); press("Save and continue");
  await waitFor(() => expect(sent("put")).toHaveLength(1)); expect(sent("put")[0].body.director).toMatchObject({ phone: "08030000000", bvn: "22212345678", nin: null, date_of_birth: "1985-01-31" });
});
it("never shows a saved BVN or NIN again, and keeps them unless they are replaced", async () => {
  application = { ...structuredClone(complete), missing: ["nin"], director: { ...complete.director, nin: { set: false, last4: null } } }; const view = show(); await heading("Director");
  expect(screen.getByText("Saved, ends in")).toHaveTextContent("4321"); expect(screen.queryByLabelText("BVN")).not.toBeInTheDocument();
  type("NIN", "98765432109"); press("Save and continue"); await waitFor(() => expect(sent("put")).toHaveLength(1));
  expect(sent("put")[0].body.director).toMatchObject({ bvn: null, nin: "98765432109" });
  await waitFor(() => expect(view.container.innerHTML).toContain("2109")); expect(view.container.innerHTML).not.toContain("98765432109"); expect(document.querySelector('input[value="98765432109"]')).toBeNull();
  expect(JSON.stringify({ ...localStorage, ...sessionStorage })).not.toContain("98765432109"); expect(document.body.textContent).not.toContain("98765432109");
});
it.each(["BVN", "NIN"])("asks for the director's agreement again when the %s is replaced", async name => {
  application = { ...structuredClone(complete), missing: ["phone"] }; show(); await heading("Director");
  const agreed = () => screen.getByRole("checkbox", { name: /The director agrees/ }); expect(agreed()).toBeChecked();
  press(`Replace the ${name}`); expect(agreed()).not.toBeChecked(); await waitFor(() => expect(screen.getByLabelText(name)).toHaveFocus());
  type(name, "11122233344"); press("Save and continue"); await waitFor(() => expect(sent("put")).toHaveLength(1));
  expect(sent("put")[0].body.director).toMatchObject({ [name.toLowerCase()]: "11122233344", consent: false });
});
it("erases a saved number, and only when it is saved", async () => {
  application = { ...structuredClone(complete), missing: ["phone"] }; show(); await heading("Director");
  press("Remove the BVN"); await waitFor(() => expect(screen.getByRole("button", { name: "Keep the saved BVN" })).toHaveFocus()); expect(screen.getByText("Removed when you save")).toBeInTheDocument();
  press("Keep the saved BVN"); await waitFor(() => expect(screen.getByRole("button", { name: "Replace the BVN" })).toHaveFocus());
  press("Remove the BVN"); expect(step(/^Director/)).toHaveAccessibleName(/Not saved/); expect(screen.getByRole("checkbox", { name: /The director agrees/ })).not.toBeChecked(); expect(sent("put")).toEqual([]);
  press("Save and continue"); await waitFor(() => expect(sent("put")).toHaveLength(1)); expect(sent("put")[0].body.director).toMatchObject({ bvn: "", nin: null });
  fireEvent.click(step(/^Director/)); expect(await screen.findByLabelText("BVN")).toHaveValue(""); expect(screen.queryByRole("button", { name: "Keep the saved BVN" })).not.toBeInTheDocument();
});
it("warns before the tab closes with something typed, and not otherwise", async () => {
  application = { ...structuredClone(complete), missing: ["tin"] }; show(); await heading("Company"); expect(warnsOnClose()).toBe(false);
  type("RC number", "RC999"); expect(warnsOnClose()).toBe(true);
  press("Save and continue"); await waitFor(() => expect(sent("put")).toHaveLength(1)); await waitFor(() => expect(warnsOnClose()).toBe(false));
});
it("keeps what was typed when a save fails or someone else changed the same step", async () => {
  application = { ...structuredClone(complete), missing: ["tin"] }; show(); await heading("Company");
  fail = call => call.method === "put" ? { status: 500, code: "SERVER_ERROR", message: "Server unavailable" } : undefined;
  type("RC number", "RC999"); press("Save and continue"); expect(await screen.findByText("Server unavailable")).toBeInTheDocument(); expect(screen.getByLabelText("RC number")).toHaveValue("RC999");
  application = { ...application, revision: 9, company: { ...application.company, rc_number: "RC555" } };
  fail = call => call.method === "put" && call.body.revision !== 9 ? { status: 409, code: "PAYROLL_CHANGED", message: "Changed" } : undefined;
  press("Save and continue"); expect(await screen.findByText("Someone else changed this step while you were editing.")).toBeInTheDocument(); expect(screen.getByLabelText("RC number")).toHaveValue("RC999");
  press("Load the latest"); expect(screen.getByLabelText("RC number")).toHaveValue("RC555"); expect(screen.queryByText(/Someone else changed/)).not.toBeInTheDocument();
});
it("saves again by itself when only another part changed", async () => {
  application = { ...structuredClone(complete), missing: ["tin"] }; show(); await heading("Company");
  application = { ...application, revision: 9, documents: [] }; fail = call => call.method === "put" && call.body.revision !== 9 ? { status: 409, code: "PAYROLL_CHANGED", message: "Changed" } : undefined;
  type("RC number", "RC999"); press("Save and continue"); await waitFor(() => expect(sent("put").map(call => call.body.revision)).toEqual([5, 9]));
  await waitFor(() => expect(screen.getByRole("heading", { name: "Director" })).toHaveFocus());
});

// ---- Documents ----
it("uploads with progress, keeps a failed file for another try, replaces and removes", async () => {
  application = { ...structuredClone(complete), documents: [], missing: ["cac_certificate"] }; show(); await heading("Documents");
  const input = () => screen.getByLabelText(/^(Choose file|Replace): CAC certificate/), pick = (file: File) => fireEvent.change(input(), { target: { files: [file] } });
  pick(new File(["x"], "a.docx", { type: "application/msword" })); expect(screen.getByRole("alert")).toHaveTextContent("Use a PDF, JPG or PNG file.");
  const large = new File(["x"], "a.pdf", { type: "application/pdf" }); Object.defineProperty(large, "size", { value: 6 * 1024 * 1024 }); pick(large); expect(screen.getByRole("alert")).toHaveTextContent("The most is 5 MB."); expect(sent("post")).toEqual([]);
  let release = () => {}; before = call => call.file ? new Promise<void>(done => { call.progress?.({ loaded: 40, total: 100 }); release = done; }) : undefined; fail = call => call.file ? { status: 502, code: "SERVER_ERROR", message: "Upload failed" } : undefined;
  const file = new File(["pdf"], "cac.pdf", { type: "application/pdf" }); pick(file); expect(await screen.findByRole("progressbar", { name: "Uploading CAC certificate" })).toBeInTheDocument(); expect(await screen.findByText("Uploading… 40%")).toBeInTheDocument();
  await act(async () => release()); expect(await screen.findByText("Upload failed")).toBeInTheDocument();
  before = () => {}; fail = () => undefined; fireEvent.click(await screen.findByRole("button", { name: /^Try again.*CAC certificate/ })); expect(await screen.findByText(/^PDF, 1 KB\. Added/)).toBeInTheDocument();
  expect(sent("post", "documents").map(call => [call.file!.get("kind"), (call.file!.get("file") as File).name])).toEqual([["cac_certificate", "cac.pdf"], ["cac_certificate", "cac.pdf"]]);
  pick(new File(["new"], "new.pdf", { type: "application/pdf" })); await waitFor(() => expect(sent("post", "documents")).toHaveLength(3)); await waitFor(() => expect(screen.getByRole("button", { name: "Remove CAC certificate" })).toBeEnabled());
  const id = application.documents[0].id; press("Remove CAC certificate"); await waitFor(() => expect(screen.queryByRole("button", { name: "Remove CAC certificate" })).not.toBeInTheDocument());
  expect(sent("delete")[0].url).toBe(`payroll/application/documents/${id}`); expect(input()).toHaveFocus();
});
it("takes a dropped file", async () => {
  application = { ...structuredClone(complete), documents: [], missing: ["cac_certificate"] }; show(); await heading("Documents");
  fireEvent.drop(screen.getByRole("heading", { name: "Proof of address" }).closest("li")!, { dataTransfer: { files: [new File(["x"], "bill.png", { type: "image/png" })] } });
  await waitFor(() => expect(sent("post", "documents")[0]?.file?.get("kind")).toBe("proof_of_address"));
});

it("shows the newest answer when an older one arrives late", async () => {
  application = structuredClone(complete); show(); await heading("Review and submit"); fireEvent.click(step(/^Documents/));
  // The certificate is stored first, but its answer comes after the one for the ID.
  const answer = api.api.defaults.adapter as (config: object) => Promise<never>; let release = () => {}; const held = new Promise<void>(done => { release = done; });
  api.api.defaults.adapter = async config => { const response = await answer(config); if (config.data instanceof FormData && config.data.get("kind") === "cac_certificate") await held; return response; };
  upload(/^Replace: CAC certificate/); await waitFor(() => expect(application.revision).toBe(6));
  press("Remove Director's ID"); await waitFor(() => expect(screen.queryByRole("button", { name: "Remove Director's ID" })).not.toBeInTheDocument());
  await act(async () => release()); await waitFor(() => expect(screen.queryByRole("progressbar")).not.toBeInTheDocument());
  expect(screen.queryByRole("button", { name: "Remove Director's ID" })).not.toBeInTheDocument(); expect(screen.getByRole("button", { name: "Remove CAC certificate" })).toBeInTheDocument();
});

// ---- Bank account ----
it("shows the bank's name before saving the company's account and says where money can go", async () => {
  application = { ...structuredClone(complete), withdrawal_account: null, missing: ["withdrawal_account"] }; show(); await heading("Bank account");
  expect(screen.getByText(/can only ever be sent back to this account/)).toBeVisible(); expect(await screen.findByRole("button", { name: "Save bank account" })).toBeDisabled();
  await screen.findByRole("option", { name: "GTBank" }); type("Bank", "058"); type("Account number", "0123456789"); expect(await screen.findByText("LANTERN FOODS LTD")).toBeInTheDocument();
  press("Save bank account"); expect(await screen.findByRole("button", { name: "Use a different account" })).toHaveFocus();
  expect(sent("put")[0]).toMatchObject({ url: "payroll/application/withdrawal-account", body: { bank_code: "058", account_number: "0123456789" } });
});

// ---- Submitting ----
it("lists what is missing and takes you to the field", async () => {
  application = { ...structuredClone(complete), missing: ["tin", "director_id"] }; show(); await heading("Company"); fireEvent.click(step(/^Review/));
  const missing = await screen.findByRole("region", { name: "Still missing: 2" }); expect(screen.getByRole("button", { name: "Submit application" })).toBeDisabled();
  fireEvent.click(within(missing).getByRole("button", { name: "Add: Tax ID (TIN)" })); await waitFor(() => expect(screen.getByLabelText("Tax ID (TIN)")).toHaveFocus());
});
it("won't submit while a step has unsaved changes", async () => {
  application = structuredClone(complete); show(); await heading("Review and submit"); fireEvent.click(step(/^Company/)); type("RC number", "RC999"); fireEvent.click(step(/^Review/));
  expect(screen.getByRole("button", { name: "Submit application" })).toHaveAccessibleDescription(/Company has changes that aren't saved/);
});
it("won't submit the old document while a new one is uploading, and says so when that fails", async () => {
  const told = vi.spyOn(notify, "error"); application = structuredClone(complete); show(); await heading("Review and submit"); fireEvent.click(step(/^Documents/));
  let release = () => {}; before = call => call.file ? new Promise<void>(done => { release = done; }) : undefined; fail = call => call.file ? { status: 502, code: "SERVER_ERROR", message: "Upload failed" } : undefined;
  upload(/^Replace: CAC certificate/); await waitFor(() => expect(sent("post", "documents")).toHaveLength(1)); fireEvent.click(step(/^Review/));
  const submit = screen.getByRole("button", { name: "Submit application" }); expect(submit).toBeDisabled(); expect(submit).toHaveAccessibleDescription(/still uploading/); expect(step(/^Documents/)).toHaveAccessibleName(/Uploading/); expect(warnsOnClose()).toBe(true);
  await act(async () => release()); await waitFor(() => expect(submit).toBeEnabled()); expect(told).toHaveBeenCalledWith(expect.stringMatching(/^CAC certificate was not uploaded/)); expect(warnsOnClose()).toBe(false); told.mockRestore();
});
it("won't submit the old bank account while another one is typed", async () => {
  application = structuredClone(complete); show(); await heading("Review and submit"); fireEvent.click(step(/^Bank account/)); press("Use a different account"); expect(warnsOnClose()).toBe(false);
  type("Account number", "99"); fireEvent.click(step(/^Review/));
  const submit = screen.getByRole("button", { name: "Submit application" }); expect(submit).toBeDisabled(); expect(submit).toHaveAccessibleDescription(/Bank account has changes that aren't saved/); expect(warnsOnClose()).toBe(true);
  fireEvent.click(step(/^Bank account/)); press("Cancel"); fireEvent.click(step(/^Review/)); expect(submit).toBeEnabled(); expect(warnsOnClose()).toBe(false);
});
it("won't accept terms that are no longer the current ones", async () => {
  application = { ...structuredClone(complete), terms_version: 2 }; show(); await heading("Review and submit");
  expect(screen.getByRole("button", { name: "Submit application" })).toBeDisabled(); expect(screen.getByRole("button", { name: "Submit application" })).toHaveAccessibleDescription(/terms have changed.*Reload the page/);
});
it("says in the terms that owners hear about a freeze, but maybe not why", async () => {
  application = structuredClone(complete); show(); await heading("Review and submit");
  expect(screen.getByRole("region", { name: "Payroll terms" })).toHaveTextContent("We tell the owners that the wallet is frozen, but we may not be able to say why.");
});
it("doesn't call an application a draft when it was turned down before it was pulled back", async () => {
  const done = vi.spyOn(notify, "success"), told = vi.spyOn(notify, "info"); application = { ...structuredClone(complete), status: "submitted" }; show(); await heading("Wallet application");
  const answer = api.api.defaults.adapter as (config: object) => Promise<never>;
  api.api.defaults.adapter = async config => { const response = await answer(config) as { data: { data: WalletApplication } }; if (config.url?.endsWith("reopen")) Object.assign(response.data.data, { status: "rejected", rejection_reason: "The RC number doesn't match." }); return response as never; };
  press("Pull back to edit"); fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Pull back" }));
  expect(await screen.findByText("The RC number doesn't match.")).toBeInTheDocument(); expect(done).not.toHaveBeenCalled(); expect(told).toHaveBeenCalledWith(expect.stringMatching(/already turned this application down/)); done.mockRestore(); told.mockRestore();
});
it("submits only with the terms accepted, then can be pulled back", async () => {
  application = structuredClone(complete); show(); await heading("Review and submit"); expect(screen.getByRole("region", { name: "Payroll terms" })).toHaveTextContent(/wallet/i);
  press("Submit application"); expect(screen.getByRole("alert")).toHaveTextContent("Read the terms and tick this box"); expect(screen.getByRole("checkbox", { name: /I accept the payroll terms for Lantern Foods Limited/ })).toHaveFocus(); expect(sent("post")).toEqual([]);
  fireEvent.click(screen.getByRole("checkbox", { name: /I accept/ })); press("Submit application");
  expect(await screen.findByText("What happens next")).toBeInTheDocument(); expect(sent("post")[0]).toMatchObject({ url: "payroll/application/submit", body: { revision: 5, terms_version: 1 } }); await waitFor(() => expect(screen.getByRole("heading", { name: "Wallet application" })).toHaveFocus());
  press("Pull back to edit"); fireEvent.click(within(await screen.findByRole("alertdialog", { name: "Pull back this application" })).getByRole("button", { name: "Pull back" }));
  expect(await heading("Apply for a payroll wallet")).toBeInTheDocument(); expect(sent("post", "reopen")).toHaveLength(1);
});
it("asks for the terms again when someone changed the application before it was submitted", async () => {
  application = structuredClone(complete); show(); await heading("Review and submit"); fireEvent.click(screen.getByRole("checkbox", { name: /I accept/ }));
  application = { ...application, revision: 8, company: { ...application.company, rc_number: "RC777" } }; fail = call => call.url.endsWith("submit") ? { status: 409, code: "PAYROLL_CHANGED", message: "Changed" } : undefined;
  press("Submit application"); expect(await screen.findByText(/it was not submitted/)).toBeInTheDocument(); expect(await screen.findByText("RC777")).toBeInTheDocument(); expect(screen.getByRole("checkbox", { name: /I accept/ })).not.toBeChecked();
});
it("tells people who can't submit who can", async () => {
  application = { ...structuredClone(complete), can_submit: false }; show(); await heading("Review and submit");
  expect(screen.getByText(/An organization owner or admin has to submit this/)).toBeInTheDocument(); expect(screen.queryByRole("checkbox", { name: /I accept/ })).not.toBeInTheDocument(); expect(screen.queryByRole("button", { name: /Submit/ })).not.toBeInTheDocument();
});
it("puts the reason for a rejection first and lets it be sent again", async () => {
  application = { ...structuredClone(complete), status: "rejected", rejection_reason: "The RC number doesn't match.", decided_at: "2026-12-25T09:00:00Z" }; show();
  expect(await screen.findByRole("region", { name: /did not approve this application/ })).toHaveTextContent("The RC number doesn't match."); expect(screen.getByRole("button", { name: "Submit again" })).toBeInTheDocument();
});
it("can't be changed while the wallet is being opened, and moves on once it is approved", async () => {
  application = { ...structuredClone(complete), status: "submitted" }; const view = show({ wallet: { status: "creating" } });
  expect(await screen.findByText("Wallet being opened")).toBeInTheDocument(); expect(screen.queryByRole("button", { name: "Pull back to edit" })).not.toBeInTheDocument(); expect(reloadStatus).toHaveBeenCalled(); view.unmount();
  application = { ...application, status: "approved" }; show(); expect(await heading("Your wallet is open")).toBeInTheDocument();
});

// ---- The wallet ----
const open = (status: Partial<PayrollStatus> = {}) => show({ wallet: { status: "active" }, ...status });
it("shows the balance, the account, the charge with an example and the limit in the server's words", async () => {
  open(); expect(await screen.findByText("₦120,500.00")).toBeInTheDocument(); expect(screen.getByText(opened.spending.explanation!)).toBeInTheDocument(); expect(screen.getByText("5012344471")).toBeInTheDocument();
  expect(screen.getByText(/If you send/)).toHaveTextContent("FairsurePay keeps about 1% of what you send, at most ₦300 each time. If you send ₦20,000, about ₦19,800 arrives. If you send ₦250,000, about ₦249,700 arrives.");
  expect(within(screen.getByRole("table", { name: "Money in and out" })).getByText("+₦100,000.00")).toBeInTheDocument();
});
it("copies the account number, and says so when the browser won't", async () => {
  const writeText = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error("denied")); vi.stubGlobal("navigator", Object.assign(Object.create(navigator), { clipboard: { writeText } }));
  open(); await screen.findByText("5012344471"); press("Copy account number"); expect(await screen.findByText("The account number is copied.")).toBeInTheDocument(); expect(writeText).toHaveBeenCalledWith("5012344471");
  press("Copy bank name"); expect(await screen.findByText(/didn't allow it/)).toBeInTheDocument(); vi.unstubAllGlobals();
});
it.each([
  ["payroll off", { enabled: false }, {}, /turned payroll off for everyone/], ["a lapsed plan", { included: false }, {}, /plan no longer includes payroll/],
  ["a freeze", {}, { status: "frozen", frozen_at: "2026-12-25T09:00:00Z" } as const, /STECHAD has frozen this wallet/], ["a closed wallet", {}, { status: "closed" } as const, /Don't send money to it/],
])("keeps showing the wallet with %s", async (_what, status, change, message) => {
  wallet = { ...opened, ...change }; open(status); expect(await screen.findByText(message)).toBeInTheDocument(); expect(screen.getByText("₦120,500.00")).toBeInTheDocument();
  if (wallet.status === "closed") expect(screen.queryByText("5012344471")).not.toBeInTheDocument();
});
it("shows what it last knew when the bank can't be reached", async () => {
  wallet = { ...opened, live: false, balance_minor: null, transactions: null, total: null }; open();
  expect(await screen.findByText("Not available right now")).toBeInTheDocument(); expect(screen.getByText("5012344471")).toBeInTheDocument(); expect(screen.getByText(/couldn't read this list/)).toBeInTheDocument();
  wallet = opened; press("Try again"); expect(await screen.findByText("₦120,500.00")).toBeInTheDocument();
});
it("steps back when the last page of money in and out empties", async () => {
  wallet = { ...opened, total: 26 }; open(); await screen.findByText("₦120,500.00"); wallet = { ...opened, total: 25 }; fireEvent.click(screen.getByRole("button", { name: /next/i }));
  await waitFor(() => expect(calls.filter(call => call.url === "payroll/wallet").map(call => call.params.page)).toEqual([1, 2, 1])); expect(await screen.findByRole("table", { name: "Money in and out" })).toBeInTheDocument(); expect(screen.queryByRole("button", { name: /next/i })).not.toBeInTheDocument();
});
