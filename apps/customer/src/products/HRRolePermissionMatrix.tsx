import { useState } from "react";
import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@stechad/ui/card";
import { Switch } from "@stechad/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@stechad/ui/table";
import { useAuthContext } from "../hooks/useAuthContext";
import { canUseHRSurface, managedPermissions, roleName } from "../hr/lib/permissions";
import ReasonDialog from "@stechad/ui/ReasonDialog";
import api from "@stechad/platform-client/apiService";
type MatrixRole = {
  role_id: string;
  role_key: string;
  name: string;
  is_system: boolean;
  permissions_managed?: boolean;
  permission_keys: string[];
};
type MatrixPermission = {
  id: string;
  key: string;
  name: string;
  super_admin?: boolean;
  admin?: boolean;
  project_manager?: boolean;
  staff?: boolean;
};
type Change = {
  label: string;
  enabled: boolean;
  resource: string;
  id: string;
  payload: Record<string, unknown>;
};
export default function HRRolePermissionMatrix({
  roles,
  permissions,
  busy,
  onLegacySystemChange,
  onLegacyCustomChange,
  onSaved,
}: {
  roles: MatrixRole[];
  permissions: MatrixPermission[];
  busy: boolean;
  onLegacySystemChange: (
    permission: MatrixPermission,
    role: string,
    enabled: boolean,
  ) => void;
  onLegacyCustomChange: (role: MatrixRole, keys: string[]) => void;
  onSaved: () => Promise<void>;
}) {
  const { user } = useAuthContext();
  const [change, setChange] = useState<Change | null>(null);
  const managed =
    managedPermissions(user) || roles.some((role) => role.permissions_managed);
  const nameOf = (key: string) => roles.find((role) => role.role_key === key)?.name || roleName({ role: key });
  const value = (
    roleKey: "super_admin" | "admin" | "project_manager" | "staff",
    permission: MatrixPermission,
  ) => {
    const local = roles.find((role) => role.role_key === roleKey);
    return managed && local
      ? local.permission_keys.includes(permission.key)
      : Boolean(permission[roleKey]);
  };
  const systemChange = (
    permission: MatrixPermission,
    role: string,
    enabled: boolean,
  ) => {
    if (managed)
      setChange({
        label: `${permission.name} for ${nameOf(role)}`,
        enabled,
        resource: "admin/role-permissions",
        id: permission.id,
        payload: { [role]: enabled },
      });
    else onLegacySystemChange(permission, role, enabled);
  };
  const customChange = (
    permission: MatrixPermission,
    role: MatrixRole,
    enabled: boolean,
  ) => {
    const keys = enabled
      ? [...role.permission_keys, permission.key]
      : role.permission_keys.filter((key) => key !== permission.key);
    if (managed)
      setChange({
        label: `${permission.name} for ${role.name}`,
        enabled,
        resource: "admin/roles",
        id: role.role_id,
        payload: { permission_keys: keys },
      });
    else onLegacyCustomChange(role, keys);
  };
  return (
    <Card>
      <CardHeader>
        <CardTitle>Role permissions</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="mb-4 text-sm text-muted-foreground">
          {managed
            ? `Managed role permissions are explicit. People with HR administration access can edit ${nameOf("admin")}, ${nameOf("project_manager")} and ${nameOf("staff")} grants; managing HR roles is required for protected ${nameOf("super_admin")} and custom role grants. Changes apply to assigned members after confirmation.`
            : `People with HR administration access can configure permissions for ${nameOf("admin")}, ${nameOf("project_manager")}, and ${nameOf("staff")} roles. Only ${nameOf("super_admin")} can change custom role permissions. ${nameOf("super_admin")} permissions are always enabled and cannot be changed.`}
        </p>
        {managed && (
          <Link
            to="/organization/products/hr/access"
            className="mb-4 inline-block text-sm text-primary underline"
          >
            Manage organization product roles and templates
          </Link>
        )}
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Permission</TableHead>
              {["super_admin", "admin", "project_manager", "staff"].map((key) => <TableHead key={key}>{nameOf(key)}</TableHead>)}
              {roles
                .filter((role) => !role.is_system)
                .map((role) => (
                  <TableHead key={role.role_id}>{role.name}</TableHead>
                ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {permissions.map((permission) => (
              <TableRow key={permission.id}>
                <TableCell>{permission.name}</TableCell>
                <TableCell>
                  <Switch
                    checked={managed ? value("super_admin", permission) : true}
                    disabled={
                      !managed ||
                      busy ||
                      !canUseHRSurface(user, ["super_admin"])
                    }
                    onCheckedChange={(enabled) =>
                      systemChange(permission, "super_admin", enabled)
                    }
                    aria-label={`${permission.name} for ${nameOf("super_admin")}`}
                  />
                </TableCell>
                {(["admin", "project_manager", "staff"] as const).map(
                  (role) => (
                    <TableCell key={role}>
                      <Switch
                        disabled={
                          busy ||
                          !canUseHRSurface(user, ["admin", "super_admin"])
                        }
                        checked={value(role, permission)}
                        onCheckedChange={(enabled) =>
                          systemChange(permission, role, enabled)
                        }
                        aria-label={`${permission.name} for ${nameOf(role)}`}
                      />
                    </TableCell>
                  ),
                )}
                {roles
                  .filter((role) => !role.is_system)
                  .map((role) => (
                    <TableCell key={role.role_id}>
                      <Switch
                        disabled={
                          busy || !canUseHRSurface(user, ["super_admin"])
                        }
                        checked={role.permission_keys.includes(permission.key)}
                        onCheckedChange={(enabled) =>
                          customChange(permission, role, enabled)
                        }
                        aria-label={`${permission.name} for ${role.name}`}
                      />
                    </TableCell>
                  ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {change && (
          <ReasonDialog
            requireReason={false}
            title={`${change.enabled ? "Enable" : "Disable"} role permission`}
            description={`${change.enabled ? "Enable" : "Disable"} ${change.label}? This updates the local role and takes effect for assigned members. Other organizations retain their settings.`}
            action="Confirm permission change"
            onClose={() => setChange(null)}
            onConfirm={async () => {
              await api.put(change.resource, change.id, change.payload);
              await onSaved();
            }}
          />
        )}
      </CardContent>
    </Card>
  );
}
