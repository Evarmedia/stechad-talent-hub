import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import api from '@stechad/platform-client/apiService';
import PlatformApp from './PlatformApp';
beforeEach(() => window.history.replaceState({}, '', '/platform-admin.html'));
it('denies an HR administrator without requesting tenant data or creating HR sockets', async () => {
  api.setToken('hr-admin'); api.setOrganization('org-a');
  const paths: string[] = [];
  api.api.defaults.adapter = async config => {
    paths.push(config.url!);
    expect(config.headers['X-Organization-Id']).toBeUndefined();
    throw { config, response: { status: 403, data: { code: 'PLATFORM_ACCESS_DENIED', message: 'Platform access has not been granted.' } } };
  };
  render(<PlatformApp />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Platform access has not been granted');
  expect(paths).toEqual(['/platform/me']);
  expect(api.getToken()).toBe('hr-admin');
  expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
});
it('enrolls MFA and shows recovery codes once before exposing platform metadata', async () => {
  api.setToken('operator');
  let verified = false; let listRequested = false;
  api.api.defaults.adapter = async config => {
    const url = config.url!; let data: unknown;
    if (url === '/platform/me') data = { user: { user_id: 'operator', email: 'operator@example.test' }, roles: [], permissions: ['platform.organizations.read'], mfa: { enrolled: verified, verified, assurance_expires_at: verified ? new Date(Date.now() + 900000).toISOString() : null }, requires_mfa_enrollment: !verified };
    else if (url === '/platform/mfa/enroll') data = { secret: 'MANUALKEY', otpauth_url: 'otpauth://totp/test?secret=MANUALKEY', expires_at: new Date(Date.now()+600000).toISOString() };
    else if (url === '/platform/mfa/confirm') { expect(JSON.parse(config.data)).toEqual({ code: '123456' }); verified = true; data = { recovery_codes: ['recovery-one', 'recovery-two'], assurance_expires_at: new Date(Date.now()+900000).toISOString() }; }
    else if (url === '/platform/organizations') { listRequested = true; data = { organizations: [], pagination: { page: 1, total: 0, totalPages: 0 } }; }
    else throw new Error(`Unexpected transport ${url}`);
    return { config, data: { success: true, data }, status: 200, statusText: 'OK', headers: {} };
  };
  render(<PlatformApp />);
  const setUp = await screen.findByRole('button', { name: 'Set up authenticator' });
  expect(screen.getByText(/lose both your authenticator and your recovery codes/)).toBeInTheDocument();
  fireEvent.click(setUp);
  expect(await screen.findByLabelText('Authenticator setup key')).toHaveAttribute('type', 'password');
  const qr = screen.getByRole('img', { name: 'QR code for your authenticator app' });
  expect(qr.querySelector('path')?.getAttribute('d')).toMatch(/^M\d/);
  fireEvent.click(screen.getByRole('button', { name: 'Show authenticator setup key' }));
  expect(screen.getByLabelText('Authenticator setup key')).toHaveAttribute('type', 'text');
  expect(listRequested).toBe(false);
  fireEvent.change(screen.getByLabelText('Authenticator code'), { target: { value: '123456' } });
  fireEvent.click(screen.getByRole('button', { name: 'Confirm authenticator' }));
  expect(await screen.findByRole('heading', { name: 'Save recovery codes' })).toBeInTheDocument();
  expect(screen.getByText(/lose both your authenticator and your recovery codes/)).toBeInTheDocument();
  expect(listRequested).toBe(false);
  const blobs: Blob[] = []; let downloaded = '';
  const revoke = vi.fn();
  vi.stubGlobal('URL', Object.assign(Object.create(URL), { createObjectURL: (blob: Blob) => { blobs.push(blob); return 'blob:recovery'; }, revokeObjectURL: revoke }));
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { downloaded = this.download; });
  fireEvent.click(screen.getByRole('button', { name: 'Download as .txt' }));
  expect(downloaded).toBe('stechad-platform-recovery-codes.txt');
  const text = await new Promise<string>(resolve => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.readAsText(blobs[0]); });
  expect(text).toContain('operator@example.test'); expect(text).toMatch(/recovery-one\nrecovery-two/);
  expect(revoke).toHaveBeenCalledWith('blob:recovery');
  vi.unstubAllGlobals(); click.mockRestore();
  fireEvent.click(screen.getByRole('button', { name: 'I have saved my recovery codes' }));
  expect(await screen.findByRole('heading', { name: 'Organizations' })).toBeInTheDocument();
  expect(listRequested).toBe(true);
  expect(localStorage.getItem('recovery_codes')).toBeNull();
});
it('limits viewer actions and returns expired MFA to verification without ending the HR session', async () => {
  api.setToken('viewer');
  let expired = false;
  api.api.defaults.adapter = async config => {
    let data: unknown;
    if (config.url === '/platform/me') data = { user: { user_id: 'viewer', email: 'viewer@example.test' }, roles: [], permissions: ['platform.organizations.read', 'platform.users.read', 'platform.audit.read'], mfa: { enrolled: true, verified: !expired, assurance_expires_at: new Date(Date.now()+900000).toISOString() }, requires_mfa_enrollment: false };
    else if (config.url === '/platform/organizations') data = { organizations: [{ organization_id: 'org-a', name: 'Alpha', slug: 'alpha', status: 'active', active_member_count: 3, owner_count: 1 }], pagination: { page: 1, total: 1, totalPages: 1 } };
    else if (config.url === '/platform/accounts-to-watch') data = { churn: [], upsell: [] };
    else { expired = true; throw { config, response: { status: 403, data: { code: 'MFA_EXPIRED', message: 'Verify platform access again.' } } }; }
    return { config, data: { success: true, data }, status: 200, statusText: 'OK', headers: {} };
  };
  render(<PlatformApp />);
  expect(await screen.findByText('Alpha')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Suspend/ })).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Role grants' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('link', { name: 'Users' }));
  expect(await screen.findByRole('button', { name: 'Verify authenticator' })).toBeInTheDocument();
  expect(api.getToken()).toBe('viewer');
});
it('requires an audit reason before an operator suspends an organization', async () => {
  api.setToken('operator'); let status = 'active';
  api.api.defaults.adapter = async config => {
    let data: unknown;
    if (config.url === '/platform/me') data = { user: { user_id: 'operator', email: 'operator@example.test' }, roles: [], permissions: ['platform.organizations.read','platform.organizations.manage'], mfa: { enrolled: true, verified: true, assurance_expires_at: new Date(Date.now()+900000).toISOString() }, requires_mfa_enrollment: false };
    else if (config.method === 'patch') { expect(config.url).toBe('/platform/organizations/org-a'); expect(JSON.parse(config.data)).toEqual({ status: 'suspended', reason: 'Security review' }); status='suspended'; data = { organization: { organization_id:'org-a', status } }; }
    else data = { organizations: [{ organization_id:'org-a', name:'Alpha', status }], pagination: { total:1,total_pages:1 } };
    return { config, data: { success:true,data }, status:200,statusText:'OK',headers:{} };
  };
  render(<PlatformApp />);
  fireEvent.click(await screen.findByRole('button', { name:'Suspend Alpha' }));
  const dialog = screen.getByRole('alertdialog');
  fireEvent.click(within(dialog).getByRole('button', { name:'Suspend organization' }));
  expect(await within(dialog).findByRole('alert')).toHaveTextContent('Enter a reason');
  expect(status).toBe('active');
  fireEvent.change(within(dialog).getByLabelText('Reason'), { target: { value:'Security review' } });
  fireEvent.click(within(dialog).getByRole('button', { name:'Suspend organization' }));
  expect(await screen.findByRole('button', { name:'Reactivate Alpha' })).toBeInTheDocument();
});
it('support restores an organization its owners deleted, until its data is erased', async () => {
  api.setToken('operator'); let status = 'archived';
  const future = new Date(Date.now() + 10 * 86400000).toISOString();
  api.api.defaults.adapter = async config => {
    let data: unknown;
    if (config.url === '/platform/me') data = { user: { user_id: 'operator', email: 'operator@example.test' }, roles: [], permissions: ['platform.organizations.read','platform.organizations.manage'], mfa: { enrolled: true, verified: true, assurance_expires_at: new Date(Date.now()+900000).toISOString() }, requires_mfa_enrollment: false };
    else if (config.method === 'patch') { expect(JSON.parse(config.data)).toEqual({ status: 'deactivated', reason: 'Owner asked to undo' }); status = 'deactivated'; data = { organization: { organization_id:'org-a', status } }; }
    else data = { organizations: [
      { organization_id:'org-a', name:'Alpha', status, archived_at: status === 'archived' ? '2026-12-01T10:00:00Z' : null, purge_after: status === 'archived' ? future : null, purged_at: null, deactivated_at: '2026-11-30T10:00:00Z' },
      { organization_id:'org-b', name:'Beta', status:'archived', archived_at:'2026-10-01T10:00:00Z', purge_after:'2026-10-31T10:00:00Z', purged_at:'2026-10-31T11:00:00Z' },
    ], pagination: { total:2,total_pages:1 } };
    return { config, data: { success:true,data }, status:200,statusText:'OK',headers:{} };
  };
  render(<PlatformApp />);
  const restore = await screen.findByRole('button', { name:'Restore Alpha' });
  expect(screen.getAllByText('Deleted by owners')).not.toHaveLength(0);
  expect(screen.getByText(/^Erased /)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name:/Beta/ })).not.toBeInTheDocument();
  fireEvent.click(restore);
  const dialog = screen.getByRole('alertdialog');
  expect(within(dialog).getByText(/nothing has been erased yet/)).toBeInTheDocument();
  fireEvent.change(within(dialog).getByLabelText('Reason'), { target: { value:'Owner asked to undo' } });
  fireEvent.click(within(dialog).getByRole('button', { name:'Restore organization' }));
  expect(await screen.findByRole('button', { name:'Suspend Alpha' })).toBeInTheDocument();
});
it('support restores an account its owner deleted, and says which organizations it could not rejoin', async () => {
  api.setToken('operator'); let deleted = true;
  const future = new Date(Date.now() + 10 * 86400000).toISOString();
  window.history.replaceState({}, '', '/platform-admin.html?view=users');
  api.api.defaults.adapter = async config => {
    let data: unknown;
    if (config.url === '/platform/me') data = { user: { user_id: 'operator', email: 'operator@example.test' }, roles: [], permissions: ['platform.users.read','platform.users.manage'], mfa: { enrolled: true, verified: true, assurance_expires_at: new Date(Date.now()+900000).toISOString() }, requires_mfa_enrollment: false };
    else if (config.method === 'patch') { expect(config.url).toBe('/platform/users/u-1'); expect(JSON.parse(config.data)).toEqual({ restore: true, reason: 'Asked by email' }); deleted = false; data = { user: { user_id: 'u-1' }, organizations_restored: ['a'], organizations_not_restored: ['b'] }; }
    else data = { users: [{ user_id: 'u-1', email: 'lola@example.test', is_active: !deleted, is_verified: true, purge_after: deleted ? future : null, purged_at: null, created_at: '2026-01-01T10:00:00Z' }], pagination: { total: 1, total_pages: 1 } };
    return { config, data: { success: true, data }, status: 200, statusText: 'OK', headers: {} };
  };
  render(<PlatformApp />);
  fireEvent.click(await screen.findByRole('button', { name: 'Restore lola@example.test' }));
  const dialog = screen.getByRole('alertdialog');
  expect(within(dialog).getByText(/nothing has been erased yet/)).toBeInTheDocument();
  fireEvent.change(within(dialog).getByLabelText('Reason'), { target: { value: 'Asked by email' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Restore account' }));
  expect(await screen.findByText(/1 organization could not be rejoined/)).toBeInTheDocument();
  expect(await screen.findByRole('button', { name: 'Suspend lola@example.test' })).toBeInTheDocument();
});
it('super admins grant a catalog role explicitly and can revoke it', async () => {
  api.setToken('super'); let granted = false; let revoked = false;
  api.api.defaults.adapter = async config => {
    let data: unknown;
    if (config.url === '/platform/me') data = { user: {user_id:'super',email:'super@example.test'},roles:[],permissions:['platform.grants.read','platform.grants.manage'],mfa:{enrolled:true,verified:true,assurance_expires_at:new Date(Date.now()+900000).toISOString()},requires_mfa_enrollment:false };
    else if (config.url === '/platform/roles') data = { roles:[{role_id:'viewer',role_key:'platform_viewer',name:'Platform viewer',permission_keys:['platform.users.read']}],permissions:['platform.users.read'] };
    else if (config.method === 'post') { expect(JSON.parse(config.data)).toEqual({user_id:'3f2a9c1e-7b4d-4e2a-9c1f-0a1b2c3d4e5f',role_id:'viewer',reason:'Read-only audit access'});granted=true;data={grant:{grant_id:'g1'}}; }
    else if (config.method === 'delete') { expect(config.url).toBe('/platform/grants/g1');revoked=true;data={grant:{grant_id:'g1'}}; }
    else data={grants:granted?[{grant_id:'g1',user_id:'target-user',email:'target@example.test',role_key:'platform_viewer',role_name:'Platform viewer',status:revoked?'revoked':'active'}]:[],pagination:{total:granted?1:0,total_pages:1}};
    return {config,status:200,statusText:'OK',headers:{},data:{success:true,data}};
  };
  render(<PlatformApp />);
  fireEvent.click(await screen.findByRole('button',{name:'Grant platform role'}));
  const dialog=screen.getByRole('alertdialog');
  fireEvent.change(await within(dialog).findByLabelText('Person'),{target:{value:'3f2a9c1e-7b4d-4e2a-9c1f-0a1b2c3d4e5f'}});
  fireEvent.change(within(dialog).getByLabelText('Platform role'),{target:{value:'viewer'}});
  fireEvent.change(within(dialog).getByLabelText('Reason'),{target:{value:'Read-only audit access'}});
  fireEvent.click(within(dialog).getByRole('button',{name:'Grant platform role'}));
  fireEvent.click(await screen.findByRole('button',{name:'Revoke role'}));
  const revokeDialog=screen.getByRole('alertdialog');
  expect(revokeDialog).toHaveTextContent('Revoke Platform viewer from target@example.test?');
  fireEvent.change(within(revokeDialog).getByLabelText('Reason'),{target:{value:'Audit complete'}});
  fireEvent.click(within(revokeDialog).getByRole('button',{name:'Revoke platform role'}));
  expect(await screen.findByText('revoked')).toBeInTheDocument();
});
it('uses recovery verification and replaces the authenticator only with an audit reason', async () => {
  api.setToken('operator'); let verified=false; let replacement=false;
  api.api.defaults.adapter = async config => {
    let data:unknown;
    if(config.url==='/platform/me') data={user:{user_id:'operator',email:'operator@example.test'},roles:[],permissions:['platform.organizations.read'],mfa:{enrolled:true,verified,assurance_expires_at:verified?new Date(Date.now()+900000).toISOString():null},requires_mfa_enrollment:false};
    else if(config.url==='/platform/mfa/verify'){expect(JSON.parse(config.data)).toEqual({recovery_code:'one-use-code'});verified=true;data={assurance_expires_at:new Date(Date.now()+900000).toISOString()};}
    else if(config.url==='/platform/mfa/enroll'){expect(JSON.parse(config.data)).toEqual({replace:true,reason:'New phone'});replacement=true;data={secret:'NEWKEY',otpauth_url:'otpauth://totp/test?secret=NEWKEY',expires_at:new Date(Date.now()+600000).toISOString()};}
    else data={organizations:[],pagination:{total:0,total_pages:1}};
    return {config,status:200,statusText:'OK',headers:{},data:{success:true,data}};
  };
  render(<PlatformApp />);
  const useRecovery=await screen.findByRole('button',{name:'Use a recovery code instead'});
  expect(screen.getByText(/lose both your authenticator and your recovery codes/)).toBeInTheDocument();
  fireEvent.click(useRecovery);
  fireEvent.change(screen.getByLabelText('Recovery code'),{target:{value:'one-use-code'}});
  fireEvent.click(screen.getByRole('button',{name:'Use recovery code'}));
  fireEvent.click(await screen.findByRole('button',{name:'Replace authenticator'}));
  const dialog=screen.getByRole('alertdialog');
  fireEvent.change(within(dialog).getByLabelText('Reason'),{target:{value:'New phone'}});
  fireEvent.click(within(dialog).getByRole('button',{name:'Start replacement'}));
  fireEvent.click(await screen.findByRole('button',{name:'Set up authenticator'}));
  expect(await screen.findByLabelText('Authenticator setup key')).toHaveValue('NEWKEY');
  expect(replacement).toBe(true); expect(api.getToken()).toBe('operator');
});
it('removes platform metadata immediately when another tab removes its access token', async () => {
  api.setToken('operator');
  api.api.defaults.adapter=async config=>({config,status:200,statusText:'OK',headers:{},data:{success:true,data:config.url==='/platform/me'?{user:{user_id:'operator',email:'operator@example.test'},roles:[],permissions:['platform.organizations.read'],mfa:{enrolled:true,verified:true,assurance_expires_at:new Date(Date.now()+900000).toISOString()},requires_mfa_enrollment:false}:{organizations:[{organization_id:'a',name:'Private workspace'}],pagination:{total:1,total_pages:1}}}});
  render(<PlatformApp />);await screen.findByText('Private workspace');
  localStorage.removeItem('stechad_token');
  window.dispatchEvent(new StorageEvent('storage',{key:'stechad_token',newValue:null}));
  expect(await screen.findByRole('heading',{name:'Platform sign-in'})).toBeInTheDocument();
  expect(screen.queryByText('Private workspace')).not.toBeInTheDocument();
});
it("shows product catalog to viewers without provisioning controls or tenant headers", async () => {
  api.setToken("viewer");
  api.setOrganization("org-a");
  window.history.replaceState({}, "", "/platform-admin.html?view=products");
  api.api.defaults.adapter = async (config) => {
    expect(config.headers["X-Organization-Id"]).toBeUndefined();
    let data: unknown;
    if (config.url === "/platform/me")
      data = {
        user: { user_id: "v", email: "v@example.test" },
        roles: [],
        permissions: ["platform.products.read"],
        mfa: {
          enrolled: true,
          verified: true,
          assurance_expires_at: new Date(Date.now() + 900000).toISOString(),
        },
      };
    else if (config.url === "/platform/products")
      data = {
        products: [
          {
            product_key: "hr",
            name: "Human resources",
            status: "available",
            self_service: true,
          },
        ],
      };
    else throw new Error(`Unexpected ${config.url}`);
    return {
      config,
      data: { success: true, data },
      status: 200,
      statusText: "OK",
      headers: {},
    };
  };
  render(<PlatformApp />);
  expect(await screen.findByText("Human resources")).toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Change HR activation" }),
  ).not.toBeInTheDocument();
});
it("publishes explicit template additions with known permissions and an audit reason", async () => {
  api.setToken("super");
  window.history.replaceState({}, "", "/platform-admin.html?view=products");
  let published = false;
  const roles = [
    "super_admin",
    "admin",
    "project_manager",
    "talent",
    "staff",
  ].map((key) => ({
    template_key: key,
    role_key: key,
    name: key,
    permission_keys: ["hr.staff"],
  }));
  api.api.defaults.adapter = async (config) => {
    expect(config.headers["X-Organization-Id"]).toBeUndefined();
    let data: unknown;
    if (config.url === "/platform/me")
      data = {
        user: { user_id: "s", email: "s@example.test" },
        roles: [],
        permissions: ["platform.products.read", "platform.products.manage"],
        mfa: {
          enrolled: true,
          verified: true,
          assurance_expires_at: new Date(Date.now() + 900000).toISOString(),
        },
      };
    else if (config.url === "/platform/products")
      data = {
        products: [{ product_key: "hr", name: "HR", status: "available" }],
        permissions: [
          { permission_key: "submit_expenses", name: "Submit expenses" },
        ],
      };
    else if (config.method === "post") {
      const payload = JSON.parse(config.data);
      expect(payload.version).toBe(2);
      expect(payload.reason).toBe("Add optional reviewer");
      expect(payload.roles.at(-1)).toEqual({
        template_key: "reviewer",
        role_key: "custom_reviewer",
        name: "Reviewer",
        description: "",
        permission_keys: ["submit_expenses"],
      });
      expect(payload.roles.slice(0, 5)).toEqual(roles);
      published = true;
      data = { version: 2 };
    } else if (config.url === "/platform/products/hr/templates")
      data = { versions: [{ version: 1, roles }] };
    else throw new Error(`Unexpected ${config.url}`);
    return {
      config,
      data: { success: true, data },
      status: 200,
      statusText: "OK",
      headers: {},
    };
  };
  render(<PlatformApp />);
  fireEvent.click(
    await screen.findByRole("button", { name: "View HR templates" }),
  );
  fireEvent.click(
    await screen.findByRole("button", {
      name: "Publish next template version",
    }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Add template role" }));
  fireEvent.click(screen.getByRole("button", { name: "Publish template" }));
  expect(screen.getByLabelText("Template key for new role 6")).toHaveFocus();
  expect(published).toBe(false);
  fireEvent.change(screen.getByLabelText("Template key for new role 6"), {
    target: { value: "reviewer" },
  });
  fireEvent.change(
    screen.getByLabelText("Role key for new role 6 (custom_ prefix)"),
    { target: { value: "custom_reviewer" } },
  );
  fireEvent.change(screen.getByLabelText("Name for reviewer"), {
    target: { value: "Reviewer" },
  });
  fireEvent.click(screen.getAllByLabelText("Submit expenses").at(-1)!);
  fireEvent.change(screen.getByLabelText("Reason"), {
    target: { value: "Add optional reviewer" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Publish template" }));
  expect(
    await screen.findByText(
      "Template version published. Organizations retain their current roles.",
    ),
  ).toBeInTheDocument();
  expect(published).toBe(true);
});

it.each(["catalog", "template"])("unmounts internal views when a denied %s mutation reveals grant loss", async (editor) => {
  api.setToken("operator");
  window.history.replaceState({}, "", "/platform-admin.html?view=products");
  let revoked = false;
  api.api.defaults.adapter = async (config) => {
    expect(config.headers["X-Organization-Id"]).toBeUndefined();
    if ((config.url === "/platform/me" && revoked) || config.method === "patch" || config.method === "post") {
      revoked = true;
      throw { config, response: { status: 403, data: { code: "PLATFORM_ACCESS_DENIED", message: "Platform access has been revoked." } } };
    }
    let data: unknown;
    if (config.url === "/platform/me") data = {
      user: { user_id: "operator", email: "operator@example.test" }, roles: [],
      permissions: ["platform.products.read", "platform.products.manage"],
      mfa: { enrolled: true, verified: true, assurance_expires_at: new Date(Date.now() + 900000).toISOString() },
    };
    else if (config.url === "/platform/products") data = { products: [{ product_key: "hr", name: "Private HR catalog", status: "available" }], permissions: [] };
    else if (config.url === "/platform/products/hr/templates") data = { versions: [{ version: 1, roles: [{ template_key: "staff", role_key: "staff", name: "Private Staff template", permission_keys: ["hr.staff"] }] }] };
    else throw new Error(`Unexpected ${config.url}`);
    return { config, data: { success: true, data }, status: 200, statusText: "OK", headers: {} };
  };
  render(<PlatformApp />);
  if (editor === "catalog") fireEvent.click(await screen.findByRole("button", { name: "Edit Private HR catalog catalog" }));
  else {
    fireEvent.click(await screen.findByRole("button", { name: "View Private HR catalog templates" }));
    fireEvent.click(await screen.findByRole("button", { name: "Publish next template version" }));
  }
  fireEvent.change(screen.getByLabelText("Reason"), { target: { value: "Reviewed catalog update" } });
  fireEvent.click(screen.getByRole("button", { name: editor === "catalog" ? "Save catalog" : "Publish template" }));
  expect(await screen.findByRole("heading", { name: "Platform sign-in" })).toBeInTheDocument();
  expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  expect(screen.queryByText("Private HR catalog")).not.toBeInTheDocument();
  expect(screen.queryByText("Private Staff template")).not.toBeInTheDocument();
  expect(api.getToken()).toBe("operator");
});
