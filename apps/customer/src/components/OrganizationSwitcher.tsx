import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import { useAuthContext } from "../hooks/useAuthContext";
import { ADD_ORGANIZATION_PATH } from "../lib/organizationPaths";

/** Native select: the operating system owns the popup and keyboard interaction. */
export default function OrganizationSwitcher() {
  const { organizations, activeOrganizationId, selectOrganization, organizationLoading } = useAuthContext();
  if (!organizations?.length) return null;
  return <div className="flex min-w-0 items-end gap-1"><label className="flex min-w-0 flex-col text-xs text-text-muted">
    Organization
    <select aria-label="Organization" value={activeOrganizationId || ""} disabled={organizationLoading}
      onChange={(event) => void selectOrganization(event.target.value)}
      className="h-9 max-w-[128px] sm:max-w-[180px] cursor-pointer border-border bg-background px-2 text-sm text-text-main hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-wait md:max-w-[240px]">
      <option value="" disabled>Choose an organization</option>
      {organizations.map((org) => <option key={org.organization_id} value={org.organization_id}>{org.name}</option>)}
    </select>
  </label>
  <Link to={ADD_ORGANIZATION_PATH} aria-label="Create or join an organization" title="Create or join an organization"
    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border bg-background text-text-muted hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
    <Plus aria-hidden="true" className="h-4 w-4" />
  </Link></div>;
}
