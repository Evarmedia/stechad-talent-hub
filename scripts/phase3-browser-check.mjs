// Controlled HTTP fixtures + the built application in a disposable Chrome profile.
// Run after npm run build. No application database or real identity is used.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createServer } from "node:http";
import { readFile, mkdtemp, rm, writeFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import path from "node:path";
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const profile = await mkdtemp(path.join(tmpdir(), "stechad-phase3-browser-"));
const requests = [];
const errors = [];
let active = false,
  assigned = false,
  catalogFailed = false,
  memberOnly = false,
  previewStale = true,
  provisionFail = true,
  templateVersion = 1;
const roles = [
  {
    role_id: "staff",
    role_key: "staff",
    name: "Staff",
    description: "Employee access",
    permission_keys: ["hr.staff", "submit_expenses"],
    template_key: "staff",
    template_version: 1,
  },
];
const permissions = [
  { permission_key: "hr.staff", name: "Staff workspace" },
  { permission_key: "submit_expenses", name: "Submit expenses" },
];
const products = () => [
  {
    product_key: "hr",
    name: "HR",
    description: "Employment operations",
    status: "available",
    self_service: true,
    activation: active ? { status: "active" } : null,
    assignment: assigned ? { status: "active" } : null,
    can_access: false,
  },
  {
    product_key: "crm",
    name: "CRM",
    description: "Customer relationships",
    status: "coming_soon",
    activation: null,
  },
];
const server = createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  const respond = (data, status = 200) => {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        success: status < 400,
        ...(status < 400 ? { data } : data),
      }),
    );
  };
  if (url.pathname.startsWith("/socket.io")) {
    requests.push({
      method: req.method,
      path: url.pathname,
      organization: req.headers["x-organization-id"],
    });
    res.writeHead(403);
    res.end("No HR socket is expected in product settings.");
    return;
  }
  if (url.pathname.startsWith("/api/")) {
    requests.push({
      method: req.method,
      path: url.pathname,
      organization: req.headers["x-organization-id"],
    });
    let body = "";
    for await (const chunk of req) body += chunk;
    const input = body ? JSON.parse(body) : {};
    if (url.pathname === "/api/auth/me")
      return respond({
        user: {
          user_id: "fixture",
          email: "owner@example.test",
          role: null,
          effective_permissions: [],
        },
        organizations: [
          { organization_id: "a", name: "Alpha organization" },
          { organization_id: "b", name: "Beta organization" },
        ],
        active_organization_id: req.headers["x-organization-id"] || null,
      });
    if (url.pathname === "/api/platform/me")
      return respond({
        user: { user_id: "fixture", email: "operator@example.test" },
        roles: [],
        permissions: [
          "platform.products.read",
          "platform.products.provision",
          "platform.products.manage",
        ],
        mfa: {
          enrolled: true,
          verified: true,
          assurance_expires_at: new Date(Date.now() + 900000).toISOString(),
        },
      });
    if (url.pathname.startsWith("/api/platform/")) {
      assert.equal(
        req.headers["x-organization-id"],
        undefined,
        "platform request must not carry tenant header",
      );
      if (url.pathname === "/api/platform/products")
        return respond({ products: products(), permissions });
      if (url.pathname === "/api/platform/organizations/a/products")
        return respond({ products: products() });
      if (
        url.pathname === "/api/platform/organizations/a/products/hr" &&
        req.method === "PUT"
      ) {
        assert.ok(input.reason);
        assert.equal(input.status, "suspended");
        if (provisionFail) {
          provisionFail = false;
          return respond({ message: "Provisioning unavailable. Retry." }, 503);
        }
        active = false;
        return respond({ activation: { status: "suspended" } });
      }
      if (
        url.pathname === "/api/platform/products/hr/templates" &&
        req.method === "GET"
      )
        return respond({
          versions: [
            {
              version: templateVersion,
              roles: [
                {
                  template_key: "staff",
                  role_key: "staff",
                  name: "Staff",
                  permission_keys: ["hr.staff"],
                },
              ],
            },
          ],
        });
      if (
        url.pathname === "/api/platform/products/hr/templates" &&
        req.method === "POST"
      ) {
        assert.equal(input.version, templateVersion + 1);
        assert.ok(input.reason);
        templateVersion++;
        return respond({ version: templateVersion });
      }
      if (
        url.pathname === "/api/platform/products/hr" &&
        req.method === "PATCH"
      ) {
        assert.ok(input.reason);
        return respond({ product: products()[0] });
      }
      return respond({ message: "Unexpected platform request" }, 404);
    }
    const organization = req.headers["x-organization-id"];
    assert.ok(
      ["a", "b"].includes(organization),
      "customer selected organization",
    );
    if (url.pathname === `/api/organizations/${organization}/products`) {
      if (!catalogFailed) {
        catalogFailed = true;
        return respond({ message: "Catalog connection failed. Retry." }, 503);
      }
      if (organization === "b") {
        await delay(100);
        return respond({ can_manage: false, products: [] });
      }
      return respond({ can_manage: !memberOnly, products: products() });
    }
    if (url.pathname === "/api/organizations/a/products/hr/activate") {
      active = true;
      assert.deepEqual(input, {});
      return respond({ activation: { status: "active" }, roles });
    }
    if (url.pathname === "/api/organizations/a/products/hr/access")
      return respond({
        can_manage: true,
        roles,
        permissions,
        members: [
          {
            membership_id: "m",
            email: "member@example.test",
            status: "active",
          },
        ],
        assignments: assigned
          ? [{ membership_id: "m", role_id: "staff", status: "active" }]
          : [],
      });
    if (url.pathname === "/api/organizations/a/products/hr/assignments/m") {
      assert.deepEqual(input, { role_id: "staff", status: "active" });
      assigned = true;
      return respond({ assignment: { status: "active" } });
    }
    if (url.pathname === "/api/organizations/a/products/hr/roles") {
      assert.equal(input.name, "Expense reviewer");
      roles.push({
        role_id: "reviewer",
        role_key: "custom_reviewer",
        name: input.name,
        permission_keys: input.permission_keys,
      });
      return respond({ role: roles.at(-1) });
    }
    if (url.pathname === "/api/organizations/a/products/hr/template-preview")
      return respond({
        current_version: 1,
        latest_version: 2,
        changes: [
          {
            role_id: "staff",
            revision: "revision-one",
            current: { name: "Staff", permission_keys: ["hr.staff"] },
            proposed: {
              name: "Team member",
              permission_keys: ["hr.staff", "submit_expenses"],
            },
          },
        ],
        additions: [],
      });
    if (
      url.pathname === "/api/organizations/a/products/hr/template-adoptions"
    ) {
      assert.deepEqual(input, {
        version: 2,
        role_ids: ["staff"],
        expected_revisions: { staff: "revision-one" },
        add_missing: false,
      });
      if (previewStale) {
        previewStale = false;
        return respond(
          {
            code: "PRODUCT_TEMPLATE_PREVIEW_STALE",
            message:
              "Role changed. Refresh the template preview and review again.",
          },
          409,
        );
      }
      return respond({ roles: [] });
    }
    return respond(
      { message: `Unexpected HR data request ${url.pathname}` },
      404,
    );
  }
  if (url.pathname === "/browser-fixture.html") {
    res.writeHead(200, { "Content-Type": "text/html" });
    return res.end("<!doctype html><title>Browser fixture</title>");
  }
  try {
    const file = path.join(
      process.cwd(),
      "dist",
      url.pathname === "/" ||
        (!path.extname(url.pathname) && !url.pathname.startsWith("/assets/"))
        ? "index.html"
        : url.pathname,
    );
    const buffer = await readFile(file);
    res.writeHead(200, {
      "Content-Type":
        {
          ".html": "text/html",
          ".js": "text/javascript",
          ".css": "text/css",
          ".svg": "image/svg+xml",
        }[path.extname(file)] || "application/octet-stream",
    });
    res.end(buffer);
  } catch {
    res.writeHead(404);
    res.end("Not found");
  }
});
server.on("upgrade", (req, socket) => {
  requests.push({
    method: "UPGRADE",
    path: req.url,
    organization: req.headers["x-organization-id"],
  });
  socket.end();
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
const chrome = spawn(
  process.env.CHROME_BIN || "/usr/bin/google-chrome",
  [
    "--headless=new",
    "--no-sandbox",
    "--disable-dev-shm-usage",
    "--disable-gpu",
    "--remote-debugging-port=0",
    `--user-data-dir=${profile}`,
    "about:blank",
  ],
  { stdio: "ignore" },
);
let debuggerOrigin;
const clients = [];
class Page {
  constructor(ws) {
    this.ws = ws;
    this.pending = new Map();
    this.next = 0;
    ws.addEventListener("message", (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id) {
        const pending = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) pending?.reject(new Error(msg.error.message));
        else pending?.resolve(msg.result);
      } else if (msg.method === "Runtime.exceptionThrown")
        errors.push(msg.params.exceptionDetails.text);
    });
  }
  async send(method, params = {}) {
    const id = ++this.next;
    const promise = new Promise((resolve, reject) =>
      this.pending.set(id, { resolve, reject }),
    );
    this.ws.send(JSON.stringify({ id, method, params }));
    return promise;
  }
  async evaluate(expression) {
    const result = await this.send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (result.exceptionDetails)
      throw new Error(
        result.exceptionDetails.exception?.description ||
          result.exceptionDetails.text,
      );
    return result.result?.value;
  }
  async wait(expression) {
    for (let i = 0; i < 100; i++) {
      if (await this.evaluate(expression)) return;
      await delay(50);
    }
    throw new Error(`Browser condition timed out: ${expression}`);
  }
  async text(text) {
    await this.wait(
      `document.body.innerText.includes(${JSON.stringify(text)})`,
    );
  }
  async click(text) {
    const selector = `[...(document.querySelector('[role="alertdialog"]')||document).querySelectorAll('button,a')].find(el=>!el.disabled&&el.textContent.trim()===${JSON.stringify(text)})`;
    await this.wait(`!!(${selector})`);
    await this.evaluate(`(${selector}).click()`);
  }
  async fill(id, value) {
    await this.wait(`!!document.getElementById(${JSON.stringify(id)})`);
    await this.evaluate(
      `(()=>{const input=document.getElementById(${JSON.stringify(id)});Object.getOwnPropertyDescriptor(input.tagName==='SELECT'?HTMLSelectElement.prototype:HTMLInputElement.prototype,'value').set.call(input,${JSON.stringify(value)});input.dispatchEvent(new Event(input.tagName==='SELECT'?'change':'input',{bubbles:true}));})()`,
    );
  }
  async navigate(url) {
    await this.send("Page.navigate", { url });
    await this.wait(`document.readyState==='complete'`);
  }
  async screenshot(name) {
    const shot = await this.send("Page.captureScreenshot", {
      format: "png",
      captureBeyondViewport: true,
    });
    await writeFile(
      path.join(tmpdir(), name),
      Buffer.from(shot.data, "base64"),
    );
  }
  async close() {
    await this.send("Page.close");
    this.ws.close();
  }
}
async function open(url) {
  const target = await (
    await fetch(
      `${debuggerOrigin}/json/new?${encodeURIComponent("about:blank")}`,
      { method: "PUT" },
    )
  ).json();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve, { once: true });
    ws.addEventListener("error", reject, { once: true });
  });
  const page = new Page(ws);
  clients.push(page);
  await page.send("Runtime.enable");
  await page.send("Page.enable");
  await page.send("Network.enable");
  await page.send("Network.setBlockedURLs", {
    urls: ["*fonts.googleapis.com*", "*fonts.gstatic.com*"],
  });
  if (url !== "about:blank") await page.navigate(url);
  return page;
}
try {
  for (let i = 0; i < 100; i++) {
    try {
      const port = (
        await readFile(path.join(profile, "DevToolsActivePort"), "utf8")
      ).split("\n")[0];
      debuggerOrigin = `http://127.0.0.1:${port}`;
      break;
    } catch {
      await delay(50);
    }
  }
  assert.ok(debuggerOrigin);
  const page = await open(`${origin}/browser-fixture.html`);
  await page.evaluate(
    `localStorage.setItem('stechad_token','fixture-access');sessionStorage.setItem('stechad_organization_id','a')`,
  );
  await page.navigate(`${origin}/organization/products`);
  await page.text("Catalog connection failed. Retry.");
  await page.click("Retry products");
  await page.text("Coming soon");
  await page.click("Activate HR");
  assert.equal(
    await page.evaluate("document.activeElement.textContent.trim()"),
    "Cancel",
  );
  await page.send("Input.dispatchKeyEvent", {
    type: "keyDown",
    key: "Escape",
    code: "Escape",
  });
  await page.send("Input.dispatchKeyEvent", {
    type: "keyUp",
    key: "Escape",
    code: "Escape",
  });
  await page.wait(`!document.querySelector('[role="alertdialog"]')`);
  await page.click("Activate HR");
  await page.click("Confirm activation");
  await page.text("Active");
  assert.equal(assigned, false);
  await page.click("Manage HR access");
  await page.text("Member assignments");
  await page.fill("member-m", "staff");
  await page.click("Assign member@example.test");
  assert.equal(assigned, false);
  await page.click("Confirm assignment");
  await page.text("Access updated.");
  assert.equal(assigned, true);
  await page.click("Create role");
  await page.click("Save role");
  assert.equal(await page.evaluate("document.activeElement.id"), "role-name");
  await page.fill("role-name", "Expense reviewer");
  await page.evaluate(
    `[...document.querySelectorAll('label')].find(el=>el.textContent.includes('Submit expenses')).click()`,
  );
  await page.click("Save role");
  await page.text("Role saved.");
  await page.click("Preview template changes");
  await page.text(
    "Current permissions: Staff workspace. Proposed: Staff workspace, Submit expenses.",
  );
  await page.evaluate(
    `document.querySelector('input[aria-label="Replace Staff with Team member"]').click()`,
  );
  await page.click("Adopt selected changes");
  await page.click("Confirm adoption");
  await page.text(
    "Role changed. Refresh the template preview and review again.",
  );
  await page.click("Preview template changes");
  await page.text(
    "Current permissions: Staff workspace. Proposed: Staff workspace, Submit expenses.",
  );
  await page.evaluate(
    `document.querySelector('input[aria-label="Replace Staff with Team member"]').click()`,
  );
  await page.click("Adopt selected changes");
  await page.click("Confirm adoption");
  await page.text("Selected template changes adopted.");
  await page.screenshot("stechad-phase3-products-desktop.png");
  await page.send("Emulation.setDeviceMetricsOverride", {
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    mobile: true,
  });
  await page.send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-motion", value: "reduce" }],
  });
  await page.screenshot("stechad-phase3-products-mobile.png");
  assert.equal(
    await page.evaluate("document.documentElement.scrollWidth <= innerWidth"),
    true,
    "customer narrow document overflow",
  );
  await page.evaluate(
    `document.querySelector('select[aria-label="Organization"]').focus()`,
  );
  await page.send("Input.dispatchKeyEvent", {
    type: "keyDown",
    key: "ArrowUp",
    code: "ArrowUp",
  });
  await page.send("Input.dispatchKeyEvent", {
    type: "keyDown",
    key: "Escape",
    code: "Escape",
  });
  assert.equal(await page.evaluate("document.activeElement.tagName"), "SELECT");
  await page.evaluate(
    `(()=>{const s=document.querySelector('select[aria-label="Organization"]');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(s,'b');s.dispatchEvent(new Event('change',{bubbles:true}));})()`,
  );
  await page.text("No products are available.");
  assert.equal(
    await page.evaluate(
      `document.body.innerText.includes('member@example.test')`,
    ),
    false,
  );
  memberOnly = true;
  await page.evaluate(`sessionStorage.setItem('stechad_organization_id','a')`);
  await page.navigate(`${origin}/organization/products`);
  await page.text("Ask an organization owner or administrator");
  assert.equal(
    await page.evaluate(
      `[...document.querySelectorAll('button')].some(el=>el.textContent==='Manage HR access')`,
    ),
    false,
  );
  assert.equal(
    requests.some((req) =>
      /socket.io|\/chat|\/admin\/|\/jobs|\/notifications/.test(req.path),
    ),
    false,
    "organization products never mounts HR traffic",
  );
  await page.navigate(`${origin}/platform-admin.html?view=products`);
  await page.text("Product administration");
  await page.fill("product-organization", "a");
  await page.click("Load organization products");
  await page.click("Provision product");
  await page.fill("provision-status", "suspended");
  await page.click("Confirm provisioning");
  assert.equal(
    await page.evaluate("document.activeElement.id"),
    "action-reason",
  );
  await page.fill("action-reason", "Controlled fixture review");
  await page.click("Confirm provisioning");
  await page.text("Provisioning unavailable. Retry.");
  assert.equal(
    await page.evaluate(`document.getElementById('action-reason').value`),
    "Controlled fixture review",
  );
  await page.click("Confirm provisioning");
  await page.text("Organization activation updated.");
  await page.click("View HR templates");
  await page.text("HR role templates");
  await page.click("Publish next template version");
  await page.fill("action-reason", "New explicit defaults");
  await page.click("Publish template");
  await page.text("Template version published.");
  await page.click("Edit HR catalog");
  await page.fill("catalog-name", "People operations");
  await page.fill("action-reason", "Clarify product name");
  await page.click("Save catalog");
  await page.text("Catalog updated.");
  await page.screenshot("stechad-phase3-platform-mobile.png");
  assert.equal(
    await page.evaluate("document.documentElement.scrollWidth <= innerWidth"),
    true,
    "platform narrow document overflow",
  );
  assert.equal(
    requests
      .filter((req) => req.path.startsWith("/api/platform/"))
      .every((req) => !req.organization),
    true,
  );
  assert.deepEqual(errors, []);
  console.log(
    JSON.stringify(
      {
        result: "passed",
        requests: requests.length,
        screenshots: [
          "stechad-phase3-products-desktop.png",
          "stechad-phase3-products-mobile.png",
          "stechad-phase3-platform-mobile.png",
        ],
        coverage: [
          "no-HR owner activation",
          "no implicit assignment",
          "confirmed assignment",
          "role validation and save",
          "selected template preview/adoption/stale recovery",
          "empty org switch",
          "ordinary member summary",
          "platform reason/retry/template/catalog",
          "keyboard Escape/select",
          "390px and reduced motion",
          "no HR requests or platform tenant headers",
        ],
      },
      null,
      2,
    ),
  );
} finally {
  for (const client of clients) {
    try {
      await client.close();
    } catch {}
  }
  chrome.kill("SIGTERM");
  await new Promise((resolve) => server.close(resolve));
  await rm(profile, {
    recursive: true,
    force: true,
    maxRetries: 5,
    retryDelay: 100,
  });
}
