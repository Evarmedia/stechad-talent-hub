import { isWorkspacePath } from "../workspace/navigation";
import { Link, useLocation } from "react-router-dom";
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuthContext } from "../hooks/useAuthContext";
import { ADD_ORGANIZATION_PATH } from "../lib/organizationPaths";
import { Button } from "@stechad/ui/button";
import LoadingScreen from "@stechad/ui/LoadingScreen";

export default function OrganizationBoundary({ children }: { children: ReactNode }) {
  const { user, loading, organizations, activeOrganizationId, organizationLoading, organizationError, tenantVersion, selectOrganization, logout } = useAuthContext();
  const cache = useQueryClient();
  const { pathname } = useLocation();
  const managementPath = isWorkspacePath(pathname);
  const globalAccountPath = pathname === "/settings";
  const publicPath = /^\/(accept-invite|forgot-password|reset-password|verify-otp|google-auth|talent-signup|login|get-started)(\/|$)/.test(pathname);
  const surface = managementPath ? "workspace" : publicPath ? "public" : "hr";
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
    else if (!managementPath && user && organizations !== null && (!activeOrganizationId || !user.role)) document.title = "Choose an organization | STECHAD";
  }, [loading, organizationLoading, user, organizations, activeOrganizationId, pathname, managementPath]);
  const authority = JSON.stringify([user?.role, user?.role_details?.role_id, user?.effective_permissions]);
  useLayoutEffect(() => { void cache.cancelQueries(); cache.clear(); }, [cache, tenantVersion, activeOrganizationId, user?.user_id, authority]);
  if (loading || organizationLoading || enteringHR) return <LoadingScreen label={enteringHR ? "Opening HR" : "Loading organization"} detail="Getting your workspace ready…" />;
  // Invitation and account recovery remain available before choosing HR access.
  if (user && organizations !== null && (!activeOrganizationId || (!user.role && !managementPath)) && !publicPath && !globalAccountPath) return <main className="flex min-h-screen items-center justify-center bg-muted p-4">
    <section className="w-full max-w-md space-y-5 rounded-xl border border-border bg-background p-6 shadow-smooth">
      <div><h1 className="text-xl font-semibold">Choose an organization</h1><p className="mt-2 text-sm text-text-muted">{activeOrganizationId ? "HR access is unavailable in this organization. Choose another organization or contact your organization administrator." : "Choose where you want to work. Your access is specific to each organization."}</p></div>
      {organizationError && <p role="alert" className="text-sm text-destructive">{organizationError}</p>}
      {organizations.length ? <div className="flex flex-col gap-3">{organizations.map((org) => <Button key={org.organization_id} variant="outline" className="h-auto min-h-11 cursor-pointer active:bg-accent justify-start whitespace-normal text-left" onClick={() => void selectOrganization(org.organization_id)}>{org.name}</Button>)}</div>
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
