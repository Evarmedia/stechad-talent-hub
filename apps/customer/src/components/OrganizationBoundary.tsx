import { isWorkspacePath } from "../workspace/navigation";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuthContext } from "../hooks/useAuthContext";
import { ADD_ORGANIZATION_PATH } from "../lib/organizationPaths";
import { Button } from "@stechad/ui/button";
import LoadingScreen from "@stechad/ui/LoadingScreen";
import { notify } from "@stechad/ui/sonner";
import { LeavePoolButton, type PoolOrganization } from "../talentPage/LeavePool";
import DeactivatedOrganization from "../dangerZone/DeactivatedOrganization";

function TalentPoolWait({ organization, others, onSelect, onSignOut }: { organization: PoolOrganization; others: PoolOrganization[]; onSelect: (id: string) => void; onSignOut: () => void }) {
  const pending = organization.talent_pool?.status === "pending";
  useEffect(() => { document.title = `${pending ? "Waiting for approval" : "Not added"} | STECHAD`; }, [pending]);
  return <main className="flex min-h-screen items-center justify-center bg-muted p-4">
    <section className="w-full max-w-md space-y-5 rounded-xl border border-border bg-background p-6 shadow-smooth" aria-labelledby="pool-wait-title">
      <div><h1 id="pool-wait-title" className="text-xl font-semibold">{pending ? `Waiting for ${organization.name} to approve you` : `${organization.name} didn't add you to their talent pool`}</h1>
        <p className="mt-2 text-sm text-text-muted">{pending ? `You joined ${organization.name}'s talent pool. They review every profile, and your portal opens as soon as they approve you.` : "You can still join other organizations' talent pools."}</p></div>
      {pending && <Link className="block text-sm font-semibold text-primary underline" to={`/talent/${organization.slug}`}>Back to {organization.name}'s page</Link>}
      {others.length > 0 && <div className="space-y-2"><h2 className="text-sm font-semibold">Your other organizations</h2><div className="flex flex-col gap-2">{others.map((org) => <Button key={org.organization_id} variant="outline" className="h-auto min-h-11 justify-start whitespace-normal text-left" onClick={() => onSelect(org.organization_id)}>{org.name}</Button>)}</div></div>}
      <div className="flex flex-wrap gap-2">{organization.talent_pool?.can_leave && <LeavePoolButton organization={organization} variant="ghost" />}<Button variant="ghost" onClick={onSignOut}>Sign out</Button></div>
    </section>
  </main>;
}

export default function OrganizationBoundary({ children }: { children: ReactNode }) {
  const { user, loading, organizations, activeOrganizationId, organizationLoading, organizationError, tenantVersion, selectOrganization, logout } = useAuthContext();
  const cache = useQueryClient();
  const { pathname, search, hash } = useLocation(), navigate = useNavigate();
  const managementPath = isWorkspacePath(pathname);
  const globalAccountPath = pathname === "/settings";
  const publicPath = /^\/(accept-invite|forgot-password|reset-password|google-auth|talent-signup|talent|login|get-started)(\/|$)/.test(pathname);
  const surface = managementPath ? "workspace" : publicPath ? "public" : "hr";
  const activeOrganization = (organizations as PoolOrganization[] | null)?.find((org) => org.organization_id === activeOrganizationId);
  const pool = activeOrganization?.talent_pool?.status;
  const waitingForPool = Boolean(user && activeOrganization && !user.role && (pool === "pending" || pool === "declined"));
  const [checkedSurface, setCheckedSurface] = useState(surface);
  const refreshing = useRef(false);
  const currentSurface = useRef(surface);
  currentSurface.current = surface;
  // History navigation must pass the same fresh-authority gate as Open HR.
  // Keep this gate outside the tenant-keyed subtree so a refresh cannot remount it.
  const enteringHR = surface === "hr" && checkedSurface !== "hr" && Boolean(user && activeOrganizationId);
  useEffect(() => {
    if (surface !== "hr") { setCheckedSurface(surface); return; }
    if (!enteringHR || refreshing.current) return;
    refreshing.current = true;
    void selectOrganization(activeOrganizationId).finally(() => {
      refreshing.current = false;
      setCheckedSurface(currentSurface.current);
    });
  }, [surface, enteringHR, activeOrganizationId, selectOrganization]);
  useEffect(() => {
    if (organizationLoading || loading) document.title = "Loading organization | STECHAD";
    else if (!managementPath && !waitingForPool && user && organizations !== null && (!activeOrganizationId || !user.role)) document.title = "Choose an organization | STECHAD";
    // Pages that set no title of their own don't keep the loading one.
    else if (document.title === "Loading organization | STECHAD") document.title = "STECHAD | HR workspace";
  }, [loading, organizationLoading, user, organizations, activeOrganizationId, pathname, managementPath, waitingForPool]);
  // A link in an email names its organization: /organization/settings?organization=<id>#payroll-wallet. It is selected first, also
  // when it is deactivated or nothing is selected yet. Billing reads its own links.
  const wanted = pathname === "/organization/settings" && user && organizations && !organizationLoading ? new URLSearchParams(search).get("organization") : null;
  useEffect(() => {
    if (!wanted) return;
    const theirs = organizations?.some((org) => org.organization_id === wanted);
    if (!theirs) notify.info("That link is for an organization you can't open with this account.");
    navigate({ pathname, hash: theirs ? hash : "" }, { replace: true });
    if (theirs && wanted !== activeOrganizationId) void selectOrganization(wanted);
  }, [wanted, organizations, activeOrganizationId, pathname, hash, navigate, selectOrganization]);
  const authority = JSON.stringify([user?.role, user?.role_details?.role_id, user?.effective_permissions]);
  useLayoutEffect(() => { void cache.cancelQueries(); cache.clear(); }, [cache, tenantVersion, activeOrganizationId, user?.user_id, authority]);
  if (loading || organizationLoading || enteringHR || wanted) return <LoadingScreen label={enteringHR ? "Opening HR" : "Loading organization"} detail="Getting your workspace ready…" />;
  // Owners of a deactivated organization get its own page: reactivate, export, or go elsewhere.
  if (user && activeOrganization?.status === "deactivated" && !publicPath && !globalAccountPath) return <DeactivatedOrganization organization={activeOrganization} others={(organizations as PoolOrganization[]).filter((org) => org !== activeOrganization)} onSelect={selectOrganization} onSignOut={() => void logout()} />;
  // Talent who joined from a talent page have no access until the organization approves them, in the app or the workspace.
  if (waitingForPool && activeOrganization && !publicPath && !globalAccountPath) return <TalentPoolWait organization={activeOrganization} others={(organizations as PoolOrganization[]).filter((org) => org !== activeOrganization)} onSelect={(id) => void selectOrganization(id)} onSignOut={() => void logout()} />;
  // Invitation and account recovery remain available before choosing HR access.
  if (user && organizations !== null && (!activeOrganizationId || (!user.role && !managementPath)) && !publicPath && !globalAccountPath) return <main className="flex min-h-screen items-center justify-center bg-muted p-4">
    <section className="w-full max-w-md space-y-5 rounded-xl border border-border bg-background p-6 shadow-smooth">
      <div><h1 className="text-xl font-semibold">Choose an organization</h1><p className="mt-2 text-sm text-text-muted">{activeOrganizationId ? "HR access is unavailable in this organization. Choose another organization or contact your organization administrator." : "Choose where you want to work. Your access is specific to each organization."}</p></div>
      {organizationError && <p role="alert" className="text-sm text-destructive">{organizationError}</p>}
      {organizations.length ? <div className="flex flex-col gap-3">{organizations.map((org) => <Button key={org.organization_id} variant="outline" className="h-auto min-h-11 cursor-pointer active:bg-accent justify-start whitespace-normal text-left" onClick={() => void selectOrganization(org.organization_id)}>{org.name}{(org as PoolOrganization).talent_pool?.status === "pending" ? " · Waiting for approval" : (org as PoolOrganization).status === "deactivated" ? " · Deactivated" : ""}</Button>)}</div>
        : <div className="space-y-2 text-sm text-text-muted"><p>You do not belong to an organization yet. Create one for your company, or join yours with the code an administrator shares.</p><Link className="font-semibold text-primary underline" to="/get-started?product=hr">Create or join an organization</Link></div>}
      {organizations.length > 0 && <Link className="block text-primary underline" to={ADD_ORGANIZATION_PATH}>Create or join another organization</Link>}
      {activeOrganizationId && <Link className="block text-primary underline" to="/workspace">Return to workspace</Link>}
      {activeOrganizationId && <Link className="block text-primary underline" to="/organization/products">Organization products</Link>}
      {activeOrganizationId && <Link className="block text-primary underline" to="/organization/billing">Organization billing</Link>}
      <div className="flex flex-wrap gap-3"><Button variant="ghost" className="cursor-pointer active:bg-accent" onClick={() => void selectOrganization(null)}>Refresh organizations</Button><Button variant="ghost" className="cursor-pointer active:bg-accent" onClick={() => void logout()}>Sign out</Button></div>
    </section>
  </main>;
  return <Fragment key={`${user?.user_id || "signed-out"}:${activeOrganizationId || "global"}:${tenantVersion}:${authority}`}>{children}</Fragment>;
}
