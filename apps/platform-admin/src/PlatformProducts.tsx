import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@stechad/ui/button";
import { Card, CardContent, CardHeader } from "@stechad/ui/card";
import { Input } from "@stechad/ui/input";
import { Label } from "@stechad/ui/label";
import api from "@stechad/platform-client/apiService";
import { getErrorMessage } from "@stechad/platform-client/errors";
import ReasonDialog from "@stechad/ui/ReasonDialog";
import type { PlatformIdentity } from "./PlatformApp";
import { selectClass, type Product } from "@stechad/platform-client/contracts/products";
type TemplateRole = {
  template_key: string;
  role_key: string;
  name: string;
  description?: string;
  permission_keys: string[];
};
type Version = { version: number; roles: TemplateRole[] };
export default function PlatformProducts({
  identity,
  onAuthorizationChanged,
}: {
  identity: PlatformIdentity;
  onAuthorizationChanged: () => void;
}) {
  const [products, setProducts] = useState<Product[]>([]);
  const [permissions, setPermissions] = useState<
    { permission_key: string; name: string }[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [reload, setReload] = useState(0);
  const sequence = useRef(0);
  const [edit, setEdit] = useState<Product | null>(null);
  const [provision, setProvision] = useState(false);
  const [activationStatus, setActivationStatus] = useState("active");
  const [organization, setOrganization] = useState("");
  const [orgProducts, setOrgProducts] = useState<Product[] | null>(null);
  const [orgBusy, setOrgBusy] = useState(false);
  const [templates, setTemplates] = useState<{
    productKey: string;
    versions: Version[];
  } | null>(null);
  const [templateBusy, setTemplateBusy] = useState(false);
  const [publish, setPublish] = useState(false);
  const fail = useCallback(
    (cause: unknown) => {
      if (
        [
          "MFA_SETUP_REQUIRED",
          "SESSION_UPGRADE_REQUIRED",
          "EMAIL_VERIFICATION_REQUIRED",
          "MFA_REQUIRED",
          "MFA_EXPIRED",
          "PLATFORM_ACCESS_DENIED",
          "PLATFORM_PERMISSION_DENIED",
          "PLATFORM_GRANT_REQUIRED",
          "PLATFORM_PERMISSION_REQUIRED",
        ].includes((cause as { code?: string }).code || "")
      )
        onAuthorizationChanged();
      else setError(getErrorMessage(cause));
    },
    [onAuthorizationChanged],
  );
  useEffect(() => {
    const request = ++sequence.current;
    setLoading(true);
    setError("");
    void api
      .get("platform/products")
      .then((response) => {
        if (request === sequence.current) {
          setProducts(response.data.products);
          setPermissions(response.data.permissions || []);
        }
      })
      .catch((cause) => {
        if (request === sequence.current) fail(cause);
      })
      .finally(() => {
        if (request === sequence.current) setLoading(false);
      });
    return () => {
      sequence.current += 1;
    };
  }, [reload, fail]);
  const canManage = identity.permissions.includes("platform.products.manage");
  const canProvision = identity.permissions.includes(
    "platform.products.provision",
  );
  const loadOrganization = async (event: React.FormEvent) => {
    event.preventDefault();
    if (orgBusy) return;
    setError("");
    setOrgProducts(null);
    if (!organization.trim()) {
      setError("Enter an organization ID.");
      document.getElementById("product-organization")?.focus();
      return;
    }
    setOrgBusy(true);
    const request = sequence.current;
    try {
      const response = await api.get(
        `platform/organizations/${encodeURIComponent(organization.trim())}/products`,
      );
      if (request === sequence.current) setOrgProducts(response.data.products);
    } catch (cause) {
      if (request === sequence.current) fail(cause);
    } finally {
      if (request === sequence.current) setOrgBusy(false);
    }
  };
  const loadTemplates = async (key: string) => {
    if (templateBusy) return;
    setTemplateBusy(true);
    setError("");
    const request = sequence.current;
    try {
      const response = await api.get(`platform/products/${key}/templates`);
      if (request === sequence.current)
        setTemplates({ productKey: key, versions: response.data.versions });
    } catch (cause) {
      if (request === sequence.current) fail(cause);
    } finally {
      if (request === sequence.current) setTemplateBusy(false);
    }
  };
  return (
    <Card>
      <CardHeader>
        <h1 className="text-2xl font-semibold">Product administration</h1>
      </CardHeader>
      <CardContent className="space-y-6">
        {message && <p role="status">{message}</p>}
        {loading && <p role="status">Loading product catalog…</p>}
        {templateBusy && <p role="status">Loading HR templates…</p>}
        {error && (
          <p role="alert" className="text-destructive">
            {error}
          </p>
        )}
        <Button
          variant="outline"
          disabled={loading}
          onClick={() => setReload((value) => value + 1)}
        >
          Refresh products
        </Button>
        <p className="text-sm text-muted-foreground">
          Product metadata and organization activations. Provisioning does not
          grant membership or HR access. Only HR is implemented; other products
          remain unavailable.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          {products.map((product) => (
            <section
              className="space-y-3 rounded-md border p-4"
              key={product.product_key}
            >
              <h2 className="text-lg font-semibold">{product.name}</h2>
              <p className="text-sm">{product.description}</p>
              <p className="text-sm">
                {product.product_key} · {product.status.replace(/_/g, " ")} ·
                Self-service {product.self_service ? "enabled" : "disabled"}
              </p>
              <div className="flex flex-wrap gap-2">
                {canManage && (
                  <Button variant="outline" onClick={() => setEdit(product)}>
                    Edit {product.name} catalog
                  </Button>
                )}
                {product.product_key === "hr" && (
                  <Button
                    variant="outline"
                    disabled={templateBusy}
                    onClick={() => void loadTemplates(product.product_key)}
                  >
                    View {product.name} templates
                  </Button>
                )}
              </div>
            </section>
          ))}
        </div>
        {!loading && !error && !products.length && <p>No catalog products.</p>}
        <section className="space-y-4">
          <h2 className="text-lg font-semibold">Organization activation</h2>
          <form
            noValidate
            onSubmit={(event) => void loadOrganization(event)}
            className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-end"
          >
            <div className="min-w-0 w-full space-y-2 sm:flex-1">
              <Label htmlFor="product-organization">Organization ID</Label>
              <Input
                id="product-organization"
                value={organization}
                disabled={orgBusy}
                onChange={(event) => {
                  setOrganization(event.target.value);
                  setOrgProducts(null);
                }}
              />
            </div>
            <Button disabled={orgBusy} aria-busy={orgBusy}>
              Load organization products
            </Button>
          </form>
          {orgBusy && <p role="status">Loading organization products…</p>}
          {orgProducts && (
            <>
              <div className="space-y-2">
                {orgProducts.map((product) => (
                  <p key={product.product_key} className="text-sm">
                    {product.name}:{" "}
                    {product.activation?.status || "Not activated"}
                  </p>
                ))}
              </div>
              {canProvision && (
                <Button
                  onClick={() => {
                    setActivationStatus("active");
                    setProvision(true);
                  }}
                >
                  Provision product
                </Button>
              )}
            </>
          )}
        </section>
        {templates && (
          <section className="space-y-4 rounded-md border p-4">
            <h2 className="text-lg font-semibold">HR role templates</h2>
            <p className="text-sm">
              Publishing a version does not update organization role copies.
              Organizations must preview and explicitly adopt changes.
            </p>
            {templates.versions.map((version) => (
              <details key={version.version} className="rounded-md border p-3">
                <summary className="cursor-pointer font-medium">
                  Version {version.version}
                </summary>
                <ul className="space-y-3 pt-3">
                  {version.roles.map((role) => (
                    <li key={role.template_key} className="break-words text-sm">
                      <strong>{role.name}</strong> · {role.role_key}
                      <p>
                        {role.permission_keys.join(", ") || "No permissions"}
                      </p>
                    </li>
                  ))}
                </ul>
              </details>
            ))}
            {!templates.versions.length && <p>No template versions.</p>}
            {canManage && templates.versions.length > 0 && (
              <Button onClick={() => setPublish(true)}>
                Publish next template version
              </Button>
            )}
          </section>
        )}
        {edit && (
          <CatalogEditor
            product={edit}
            onClose={() => setEdit(null)}
            onSaved={() => {
              setMessage("Catalog updated.");
              setReload((value) => value + 1);
            }}
            onAuthorizationChanged={onAuthorizationChanged}
          />
        )}
        {provision && (
          <ReasonDialog
            title="Provision organization product"
            description={`Change HR activation for organization ${organization.trim()}? Suspension stops its members' HR access. Activation creates roles without assigning any member.`}
            action="Confirm provisioning"
            onClose={() => setProvision(false)}
            onConfirm={async (reason) => {
              try {
                await api.request(
                  `platform/organizations/${encodeURIComponent(organization.trim())}/products/hr`,
                  { method: "PUT", data: { status: activationStatus, reason } },
                );
                setOrgProducts(null);
                setMessage("Organization activation updated.");
              } catch (cause) {
                fail(cause);
                throw cause;
              }
            }}
          >
            <Label htmlFor="provision-status">Activation status</Label>
            <select
              id="provision-status"
              className={selectClass}
              value={activationStatus}
              onChange={(event) => setActivationStatus(event.target.value)}
            >
              <option value="active">Active</option>
              <option value="suspended">Suspended</option>
            </select>
          </ReasonDialog>
        )}
        {publish && templates && (
          <TemplateEditor
            productKey={templates.productKey}
            permissions={permissions}
            latest={
              [...templates.versions].sort((a, b) => b.version - a.version)[0]
            }
            onClose={() => setPublish(false)}
            onSaved={() => {
              setMessage(
                "Template version published. Organizations retain their current roles.",
              );
              void loadTemplates(templates.productKey);
            }}
            onAuthorizationChanged={onAuthorizationChanged}
          />
        )}
      </CardContent>
    </Card>
  );
}
function CatalogEditor({
  product,
  onClose,
  onSaved,
  onAuthorizationChanged,
}: {
  product: Product;
  onClose: () => void;
  onSaved: () => void;
  onAuthorizationChanged: () => void;
}) {
  const [name, setName] = useState(product.name);
  const [description, setDescription] = useState(product.description || "");
  const [status, setStatus] = useState(product.status);
  const [selfService, setSelfService] = useState(!!product.self_service);
  const [invalid, setInvalid] = useState(false);
  return (
    <ReasonDialog
      title={`Edit ${product.name} catalog`}
      description="Update catalog metadata. Future products cannot become executable through catalog edits. Existing organization role copies are preserved."
      action="Save catalog"
      onClose={onClose}
      validate={() => {
        if (!name.trim()) {
          setInvalid(true);
          document.getElementById("catalog-name")?.focus();
          return false;
        }
        return true;
      }}
      onConfirm={async (reason) => {
        try {
          await api.request(`platform/products/${product.product_key}`, {
            method: "PATCH",
            data: {
              name: name.trim(),
              description,
              status,
              self_service: selfService,
              reason,
            },
          });
          onSaved();
        } catch (cause) {
          if ((cause as { code?: string }).code?.startsWith("MFA_"))
            onAuthorizationChanged();
          throw cause;
        }
      }}
    >
      <Label htmlFor="catalog-name">Product name</Label>
      <Input
        id="catalog-name"
        value={name}
        aria-invalid={invalid}
        aria-describedby={invalid ? "catalog-error" : undefined}
        maxLength={100}
        onChange={(event) => {
          setName(event.target.value);
          setInvalid(false);
        }}
      />
      {invalid && (
        <p id="catalog-error" role="alert">
          Enter a product name.
        </p>
      )}
      <Label htmlFor="catalog-description">Description</Label>
      <Input
        id="catalog-description"
        value={description}
        maxLength={1000}
        onChange={(event) => setDescription(event.target.value)}
      />
      <Label htmlFor="catalog-status">Availability</Label>
      <select
        id="catalog-status"
        className={selectClass}
        value={status}
        onChange={(event) => setStatus(event.target.value)}
      >
        {(product.product_key === "hr"
          ? ["available", "unavailable"]
          : ["coming_soon", "unavailable"]
        ).map((value) => (
          <option key={value} value={value}>
            {value.replace("_", " ")}
          </option>
        ))}
      </select>
      {product.product_key === "hr" && (
        <label className="flex gap-3 text-sm">
          <input
            type="checkbox"
            checked={selfService}
            onChange={(event) => setSelfService(event.target.checked)}
          />
          Allow organization self-service activation
        </label>
      )}
    </ReasonDialog>
  );
}
function TemplateEditor({
  productKey,
  latest,
  permissions,
  onClose,
  onSaved,
  onAuthorizationChanged,
}: {
  productKey: string;
  latest: Version;
  permissions: { permission_key: string; name: string }[];
  onClose: () => void;
  onSaved: () => void;
  onAuthorizationChanged: () => void;
}) {
  const [roles, setRoles] = useState(
    latest.roles.map((role) => ({
      ...role,
      permission_keys: [...role.permission_keys],
    })),
  );
  const [invalid, setInvalid] = useState(-1);
  const [invalidField, setInvalidField] = useState("name");
  return (
    <ReasonDialog
      title={`Publish template version ${latest.version + 1}`}
      description="Publish an immutable version. Review each role name and permission key. Organization administrators decide which copies to adopt; publication changes no member access."
      action="Publish template"
      onClose={onClose}
      validate={() => {
        for (let index = 0; index < roles.length; index++) {
          const role = roles[index];
          const field = !/^[a-z][a-z0-9_]{0,63}$/.test(role.template_key)
            ? "key"
            : !/^[a-z][a-z0-9_]{0,63}$/.test(role.role_key) ||
                (index >= latest.roles.length &&
                  !role.role_key.startsWith("custom_"))
              ? "role-key"
              : !role.name.trim()
                ? "name"
                : null;
          if (field) {
            setInvalid(index);
            setInvalidField(field);
            document.getElementById(`template-${field}-${index}`)?.focus();
            return false;
          }
        }
        return true;
      }}
      onConfirm={async (reason) => {
        try {
          await api.post(`platform/products/${productKey}/templates`, {
            version: latest.version + 1,
            roles,
            reason,
          });
          onSaved();
        } catch (cause) {
          if ((cause as { code?: string }).code?.startsWith("MFA_"))
            onAuthorizationChanged();
          throw cause;
        }
      }}
    >
      {roles.map((role, index) => (
        <fieldset key={index} className="space-y-2 rounded-md border p-3">
          <legend className="px-1 text-sm font-medium">
            {role.template_key} · {role.role_key}
          </legend>
          {index >= latest.roles.length && (
            <>
              <Label htmlFor={`template-key-${index}`}>
                Template key for new role {index + 1}
              </Label>
              <Input
                id={`template-key-${index}`}
                value={role.template_key}
                maxLength={64}
                aria-invalid={invalid === index && invalidField === "key"}
                aria-describedby={
                  invalid === index && invalidField === "key"
                    ? `template-error-${index}`
                    : undefined
                }
                onChange={(event) =>
                  setRoles(
                    roles.map((item, i) =>
                      i === index
                        ? { ...item, template_key: event.target.value }
                        : item,
                    ),
                  )
                }
              />
              <Label htmlFor={`template-role-key-${index}`}>
                Role key for new role {index + 1} (custom_ prefix)
              </Label>
              <Input
                id={`template-role-key-${index}`}
                value={role.role_key}
                maxLength={64}
                aria-invalid={invalid === index && invalidField === "role-key"}
                aria-describedby={
                  invalid === index && invalidField === "role-key"
                    ? `template-error-${index}`
                    : undefined
                }
                onChange={(event) =>
                  setRoles(
                    roles.map((item, i) =>
                      i === index
                        ? { ...item, role_key: event.target.value }
                        : item,
                    ),
                  )
                }
              />
            </>
          )}
          <Label htmlFor={`template-name-${index}`}>
            Name for {role.template_key || "new role"}
          </Label>
          <Input
            id={`template-name-${index}`}
            value={role.name}
            aria-invalid={invalid === index && invalidField === "name"}
            aria-describedby={
              invalid === index ? `template-error-${index}` : undefined
            }
            onChange={(event) =>
              setRoles(
                roles.map((item, i) =>
                  i === index ? { ...item, name: event.target.value } : item,
                ),
              )
            }
          />
          {invalid === index && (
            <p id={`template-error-${index}`} role="alert">
              Enter a valid {invalidField.replace("-", " ")}. Keys start with a
              lowercase letter and use letters, numbers or underscores.
            </p>
          )}
          <fieldset className="space-y-2">
            <legend className="mb-2 text-sm font-medium">
              Permissions for {role.template_key || "new role"}
            </legend>
            {permissions.map((permission) => (
              <label
                key={permission.permission_key}
                className="flex items-start gap-3 text-sm"
              >
                <input
                  type="checkbox"
                  checked={role.permission_keys.includes(
                    permission.permission_key,
                  )}
                  onChange={(event) =>
                    setRoles(
                      roles.map((item, i) =>
                        i === index
                          ? {
                              ...item,
                              permission_keys: event.target.checked
                                ? [
                                    ...item.permission_keys,
                                    permission.permission_key,
                                  ]
                                : item.permission_keys.filter(
                                    (key) => key !== permission.permission_key,
                                  ),
                            }
                          : item,
                      ),
                    )
                  }
                />
                {permission.name}
              </label>
            ))}
            {!permissions.length && (
              <p className="text-sm break-words">
                {role.permission_keys.join(", ") || "No permissions"}. Refresh
                products to load the permission catalog before changing
                permissions.
              </p>
            )}
          </fieldset>
          {index >= latest.roles.length && (
            <Button
              type="button"
              variant="ghost"
              onClick={() => setRoles(roles.filter((_, i) => i !== index))}
            >
              Remove new template role {index + 1}
            </Button>
          )}
        </fieldset>
      ))}
      <Button
        type="button"
        variant="outline"
        disabled={roles.length >= 50}
        onClick={() =>
          setRoles([
            ...roles,
            {
              template_key: "",
              role_key: "custom_",
              name: "",
              description: "",
              permission_keys: [],
            },
          ])
        }
      >
        Add template role
      </Button>
    </ReasonDialog>
  );
}
