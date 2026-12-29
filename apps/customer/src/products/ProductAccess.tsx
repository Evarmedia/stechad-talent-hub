import { useEffect, useRef, useState } from "react";
import { Button } from "@stechad/ui/button";
import { Card, CardHeader, CardContent } from "@stechad/ui/card";
import { Input } from "@stechad/ui/input";
import { Label } from "@stechad/ui/label";
import ReasonDialog from "@stechad/ui/ReasonDialog";
import api from "@stechad/platform-client/apiService";
import { getErrorMessage } from "@stechad/platform-client/errors";
import { notify } from "@stechad/ui/sonner";
import { impliedPermission, permissionHints } from "../hr/lib/permissions";
import { selectClass, type Access, type Role } from "@stechad/platform-client/contracts/products";
type Preview = {
  current_version: number;
  latest_version: number;
  changes: {
    role_id: string;
    revision: string;
    current: { name: string; description?: string | null; permission_keys: string[] };
    proposed: { name: string; description?: string | null; permission_keys: string[] };
  }[];
  additions: {
    template_key: string;
    name: string;
    description?: string | null;
    permission_keys: string[];
  }[];
};
export default function ProductAccess({
  base,
  onClose,
  embedded = false,
}: {
  base: string;
  onClose: () => void;
  // Embedded in a product page's Access tab: the tab names it and navigation closes it.
  embedded?: boolean;
}) {
  const [access, setAccess] = useState<Access | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);
  const [page, setPage] = useState(1);
  const [rolePage, setRolePage] = useState(1);
  const [choices, setChoices] = useState<Record<string, string>>({});
  const [preview, setPreview] = useState<Preview | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [addMissing, setAddMissing] = useState(false);
  const [previewBusy, setPreviewBusy] = useState(false);
  const [confirm, setConfirm] = useState<{
    title: string;
    description: string;
    action: string;
    run: () => Promise<void>;
  } | null>(null);
  const [edit, setEdit] = useState<Role | "new" | null>(null);
  const sequence = useRef(0);
  useEffect(() => {
    document.getElementById("product-access-title")?.focus();
  }, []);
  useEffect(() => {
    const request = ++sequence.current;
    setLoading(true);
    setError("");
    setAccess(null);
    void api
      .get(`${base}/access`)
      .then((response) => {
        if (request === sequence.current) {
          setAccess(response.data);
          setPage((current) =>
            Math.min(
              current,
              Math.max(1, Math.ceil(response.data.members.length / 20)),
            ),
          );
          setRolePage((current) =>
            Math.min(
              current,
              Math.max(1, Math.ceil(response.data.roles.length / 20)),
            ),
          );
        }
      })
      .catch((cause) => {
        if (request === sequence.current) setError(getErrorMessage(cause));
      })
      .finally(() => {
        if (request === sequence.current) setLoading(false);
      });
    return () => {
      sequence.current += 1;
    };
  }, [base, reload]);
  const permissionNames = (keys: string[]) =>
    keys
      .map(
        (key) =>
          access?.permissions.find(
            (permission) => permission.permission_key === key,
          )?.name || key,
      )
      .join(", ");
  const refresh = () => setReload((value) => value + 1);
  const assignment = (
    membershipId: string,
    roleId: string,
    status: string,
    email: string,
  ) =>
    setConfirm({
      title: status === "active" ? "Assign HR access" : "Revoke HR access",
      description:
        status === "active"
          ? `Assign ${email} the selected HR role? Its permissions take effect immediately. Organization management alone does not grant HR access.`
          : `Revoke ${email}'s HR access? Membership and retained employment records remain.`,
      action: status === "active" ? "Confirm assignment" : "Confirm revocation",
      run: async () => {
        await api.request(
          `${base}/assignments/${encodeURIComponent(membershipId)}`,
          { method: "PUT", data: { role_id: roleId, status } },
        );
        notify.success("Access updated.");
        refresh();
      },
    });
  const loadPreview = async () => {
    if (previewBusy) return;
    setPreviewBusy(true);
    const request = sequence.current;
    try {
      const response = await api.get(`${base}/template-preview`);
      if (request === sequence.current) {
        setPreview(response.data);
        setSelected([]);
        setAddMissing(false);
      }
    } catch (cause) {
      if (request === sequence.current) notify.error(getErrorMessage(cause));
    } finally {
      if (request === sequence.current) setPreviewBusy(false);
    }
  };
  return (
    <Card id="product-access-panel">
      <CardHeader className={embedded ? "sr-only" : "flex flex-wrap gap-3"}>
        <h2
          id="product-access-title"
          tabIndex={-1}
          className="text-xl font-semibold"
        >
          HR access management
        </h2>
        {!embedded && <Button variant="ghost" onClick={onClose}>
          Close access management
        </Button>}
      </CardHeader>
      <CardContent className={embedded ? "space-y-6 pt-6" : "space-y-6"}>
        {loading && <p role="status">Loading access…</p>}
        {error && (
          <div role="alert">
            <p className="text-destructive">{error}</p>
            <Button variant="outline" onClick={refresh}>
              Retry access
            </Button>
          </div>
        )}
        {access?.can_manage && (
          <>
            <section className="space-y-3">
              <h3 className="font-semibold">Member assignments</h3>
              <p className="text-sm text-muted-foreground">
                Only active members can receive access. Choose a local role,
                then confirm the assignment.
              </p>
              <div
                className="overflow-x-auto rounded-md border"
                role="region"
                aria-label="Member assignments"
                tabIndex={0}
              >
                <table className="w-full text-left text-sm">
                  <thead className="bg-muted">
                    <tr>
                      <th scope="col" className="p-3">
                        Member
                      </th>
                      <th scope="col" className="p-3">
                        HR role
                      </th>
                      <th scope="col" className="p-3">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {access.members
                      .slice((page - 1) * 20, page * 20)
                      .map((member) => {
                        const current = access.assignments.find(
                          (item) =>
                            item.membership_id === member.membership_id &&
                            item.status === "active",
                        );
                        const role =
                          choices[member.membership_id] ??
                          current?.role_id ??
                          "";
                        return (
                          <tr key={member.membership_id} className="border-t">
                            <td className="break-words p-3">
                              {member.email}
                              <p className="text-muted-foreground">
                                {member.status}
                                {current ? " · Assigned" : " · No access"}
                              </p>
                            </td>
                            <td className="p-3">
                              <label
                                className="sr-only"
                                htmlFor={`member-${member.membership_id}`}
                              >
                                Role for {member.email}
                              </label>
                              <select
                                id={`member-${member.membership_id}`}
                                className={selectClass}
                                disabled={member.status !== "active"}
                                value={role}
                                onChange={(event) =>
                                  setChoices({
                                    ...choices,
                                    [member.membership_id]: event.target.value,
                                  })
                                }
                              >
                                <option value="">Choose role</option>
                                {access.roles.map((item) => (
                                  <option
                                    key={item.role_id}
                                    value={item.role_id}
                                  >
                                    {item.name}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="p-3">
                              <div className="flex flex-wrap gap-2">
                                <Button
                                  variant="outline"
                                  disabled={!role || member.status !== "active"}
                                  onClick={() =>
                                    assignment(
                                      member.membership_id,
                                      role,
                                      "active",
                                      member.email,
                                    )
                                  }
                                >
                                  Assign {member.email}
                                </Button>
                                {current && (
                                  <Button
                                    variant="outline"
                                    onClick={() =>
                                      assignment(
                                        member.membership_id,
                                        current.role_id,
                                        "revoked",
                                        member.email,
                                      )
                                    }
                                  >
                                    Revoke {member.email}
                                  </Button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
                {!access.members.length && (
                  <p className="p-4">No members available for assignment.</p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-sm">
                  {access.members.length} members · Page {page} of{" "}
                  {Math.max(1, Math.ceil(access.members.length / 20))}
                </span>
                <Button
                  variant="outline"
                  disabled={page === 1}
                  onClick={() => setPage(page - 1)}
                >
                  Previous members
                </Button>
                <Button
                  variant="outline"
                  disabled={page * 20 >= access.members.length}
                  onClick={() => setPage(page + 1)}
                >
                  Next members
                </Button>
              </div>
            </section>
            <section className="space-y-3">
              <h3 className="font-semibold">Organization roles</h3>
              <p className="text-sm text-muted-foreground">
                Changes affect this organization's role copies. Custom roles use
                the self-service workspace; permissions determine the features they can
                use.
              </p>
              <Button onClick={() => setEdit("new")}>Create role</Button>
              <div className="grid gap-3 sm:grid-cols-2">
                {access.roles
                  .slice((rolePage - 1) * 20, rolePage * 20)
                  .map((role) => (
                    <div
                      className="space-y-2 rounded-md border p-4"
                      key={role.role_id}
                    >
                      <h4 className="font-medium">{role.name}</h4>
                      <p className="text-sm break-words">{role.description}</p>
                      <p className="text-sm text-muted-foreground">
                        {role.permission_keys.length} permissions
                        {role.template_version
                          ? ` · Template version ${role.template_version}`
                          : ""}
                      </p>
                      <Button variant="outline" onClick={() => setEdit(role)}>
                        Edit {role.name}
                      </Button>
                    </div>
                  ))}
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-sm">
                  {access.roles.length} roles · Page {rolePage} of{" "}
                  {Math.max(1, Math.ceil(access.roles.length / 20))}
                </span>
                <Button
                  variant="outline"
                  disabled={rolePage === 1}
                  onClick={() => setRolePage(rolePage - 1)}
                >
                  Previous roles
                </Button>
                <Button
                  variant="outline"
                  disabled={rolePage * 20 >= access.roles.length}
                  onClick={() => setRolePage(rolePage + 1)}
                >
                  Next roles
                </Button>
              </div>
              {!access.roles.length && (
                <p>
                  No organization roles. Preview the template to add missing
                  roles.
                </p>
              )}
            </section>
            <section className="space-y-3">
              <h3 className="font-semibold">Role template updates</h3>
              <p className="text-sm text-muted-foreground">
                Preview is read-only. Only selected role copies are replaced;
                skipped roles and custom roles retain their settings.
              </p>
              <Button
                variant="outline"
                disabled={previewBusy}
                aria-busy={previewBusy}
                onClick={() => void loadPreview()}
              >
                Preview template changes
              </Button>
              {previewBusy && <p role="status">Loading template preview…</p>}
              {preview && (
                <div className="space-y-4 rounded-md border p-4">
                  <p>Template version {preview.latest_version}</p>
                  {!preview.changes.length && !preview.additions.length && (
                    <p>Your template roles are up to date.</p>
                  )}
                  {preview.changes.map((change) => (
                    <label
                      key={change.role_id}
                      className="flex items-start gap-3"
                    >
                      <input
                        type="checkbox"
                        aria-label={`Replace ${change.current.name} with ${change.proposed.name}`}
                        checked={selected.includes(change.role_id)}
                        onChange={(event) =>
                          setSelected(
                            event.target.checked
                              ? [...selected, change.role_id]
                              : selected.filter((id) => id !== change.role_id),
                          )
                        }
                      />
                      <span className="min-w-0 text-sm">
                        Replace {change.current.name} with{" "}
                        {change.proposed.name}
                        <span className="block whitespace-pre-wrap break-words text-muted-foreground">
                          Current description: {change.current.description || "None"}
                        </span>
                        <span className="block whitespace-pre-wrap break-words text-muted-foreground">
                          Proposed description: {change.proposed.description || "None"}
                        </span>
                        <span className="block break-words text-muted-foreground">
                          Current permissions:{" "}
                          {permissionNames(change.current.permission_keys) ||
                            "None"}
                          . Proposed:{" "}
                          {permissionNames(change.proposed.permission_keys) ||
                            "None"}
                          .
                        </span>
                      </span>
                    </label>
                  ))}
                  {preview.additions.length > 0 && (
                    <label className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        checked={addMissing}
                        onChange={(event) =>
                          setAddMissing(event.target.checked)
                        }
                      />
                      <span className="text-sm">
                        Add missing template roles:{" "}
                        {preview.additions
                          .map(
                            (item) =>
                              `${item.name} — Description: ${item.description || "None"} (${permissionNames(item.permission_keys) || "No permissions"})`,
                          )
                          .join("; ")}
                      </span>
                    </label>
                  )}
                  <Button
                    disabled={!selected.length && !addMissing}
                    onClick={() =>
                      setConfirm({
                        title: "Adopt template changes",
                        description: `Replace ${selected.length} selected role copies${addMissing ? " and add missing template roles" : ""}? This changes permissions for assigned members. Skipped and custom roles remain unchanged.`,
                        action: "Confirm adoption",
                        run: async () => {
                          try {
                            await api.post(`${base}/template-adoptions`, {
                              version: preview.latest_version,
                              role_ids: selected,
                              expected_revisions: Object.fromEntries(
                                preview.changes
                                  .filter((change) =>
                                    selected.includes(change.role_id),
                                  )
                                  .map((change) => [
                                    change.role_id,
                                    change.revision,
                                  ]),
                              ),
                              add_missing: addMissing,
                            });
                          } catch (cause) {
                            if (
                              (cause as { code?: string }).code ===
                              "PRODUCT_TEMPLATE_PREVIEW_STALE"
                            ) {
                              setPreview(null);
                              setSelected([]);
                              notify.error(getErrorMessage(cause));
                              return;
                            }
                            throw cause;
                          }
                          setPreview(null);
                          notify.success("Selected template changes adopted.");
                          refresh();
                        },
                      })
                    }
                  >
                    Adopt selected changes
                  </Button>
                </div>
              )}
            </section>
          </>
        )}
        {access && !access.can_manage && (
          <p role="alert">
            Organization management permission is required. Return to products
            to view your access.
          </p>
        )}
        {confirm && (
          <ReasonDialog
            requireReason={false}
            title={confirm.title}
            description={confirm.description}
            action={confirm.action}
            onConfirm={confirm.run}
            onClose={() => setConfirm(null)}
          />
        )}
        {edit && access && (
          <RoleEditor
            role={edit}
            permissions={access.permissions}
            base={base}
            onClose={() => setEdit(null)}
            onSaved={() => {
              notify.success("Role saved.");
              refresh();
            }}
          />
        )}
      </CardContent>
    </Card>
  );
}
function RoleEditor({
  role,
  permissions,
  base,
  onClose,
  onSaved,
}: {
  role: Role | "new";
  permissions: Access["permissions"];
  base: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(role === "new" ? "" : role.name);
  const [description, setDescription] = useState(
    role === "new" ? "" : role.description || "",
  );
  const [keys, setKeys] = useState<string[]>(
    role === "new" ? [] : role.permission_keys,
  );
  const [invalid, setInvalid] = useState(false);
  return (
    <ReasonDialog
      requireReason={false}
      title={role === "new" ? "Create organization role" : `Edit ${role.name}`}
      description="Saving replaces this role's name, description and permissions for this organization. Existing assigned members receive the updated permissions."
      action="Save role"
      onClose={onClose}
      validate={() => {
        if (!name.trim()) {
          setInvalid(true);
          document.getElementById("role-name")?.focus();
          return false;
        }
        return true;
      }}
      onConfirm={async () => {
        const payload = {
          name: name.trim(),
          description,
          permission_keys: keys,
        };
        if (role === "new") await api.post(`${base}/roles`, payload);
        else
          await api.request(
            `${base}/roles/${encodeURIComponent(role.role_id)}`,
            { method: "PATCH", data: payload },
          );
        onSaved();
      }}
    >
      <div className="space-y-2">
        <Label htmlFor="role-name">Role name</Label>
        <Input
          id="role-name"
          value={name}
          maxLength={100}
          aria-invalid={invalid}
          aria-describedby={invalid ? "role-name-error" : undefined}
          onChange={(event) => {
            setName(event.target.value);
            setInvalid(false);
          }}
        />
        {invalid && (
          <p
            id="role-name-error"
            role="alert"
            className="text-sm text-destructive"
          >
            Enter a role name.
          </p>
        )}
        <Label htmlFor="role-description">Description</Label>
        <Input
          id="role-description"
          value={description}
          maxLength={1000}
          onChange={(event) => setDescription(event.target.value)}
        />
      </div>
      <fieldset className="space-y-2">
        <legend className="mb-2 font-medium">Permissions</legend>
        {permissions.map(({ permission_key: key, name }) => {
          const implied = impliedPermission(key, keys);
          const hint = implied
            ? "Always included with managing HR roles."
            : permissionHints[key];
          return (
            <label key={key} className="flex items-start gap-3 text-sm">
              <input
                type="checkbox"
                aria-describedby={hint ? `role-${key}` : undefined}
                disabled={implied}
                checked={implied || keys.includes(key)}
                onChange={(event) =>
                  setKeys(
                    event.target.checked
                      ? [...keys, key]
                      : keys.filter((held) => held !== key),
                  )
                }
              />
              <span>
                {name}
                {hint && (
                  <span
                    id={`role-${key}`}
                    aria-hidden="true"
                    className="block text-xs text-muted-foreground"
                  >
                    {hint}
                  </span>
                )}
              </span>
            </label>
          );
        })}
      </fieldset>
    </ReasonDialog>
  );
}
