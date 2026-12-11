import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAuthContext } from "../hooks/useAuthContext";
import OrganizationSwitcher from "../components/OrganizationSwitcher";
import { Button, buttonVariants } from "@stechad/ui/button";
import { Card, CardContent, CardHeader } from "@stechad/ui/card";
import ReasonDialog from "@stechad/ui/ReasonDialog";
import api from "@stechad/platform-client/apiService";
import { getErrorMessage } from "@stechad/platform-client/errors";
import ProductAccess from "./ProductAccess";
import type { Product } from "@stechad/platform-client/contracts/products";
export default function OrganizationProducts({ embedded = false }: { embedded?: boolean }) {
  const { activeOrganizationId, user, logout } = useAuthContext();
  const [data, setData] = useState<{
    products: Product[];
    can_manage: boolean;
  } | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);
  const [activate, setActivate] = useState<Product | null>(null);
  const [manage, setManage] = useState<string | null>(null);
  const sequence = useRef(0);
  const manageTrigger = useRef<HTMLElement | null>(null);
  const base = `organizations/${encodeURIComponent(activeOrganizationId)}/products`;
  useEffect(() => {
    document.title = "Organization products | STECHAD";
    const request = ++sequence.current;
    setData(null);
    setError("");
    setLoading(true);
    void api
      .get(base)
      .then((response) => {
        if (request === sequence.current) setData(response.data);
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
  return (
    <div className="min-h-screen bg-muted/40">
      {!embedded && <header className="border-b bg-background p-4">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4">
          <span className="font-montserrat font-bold text-primary">
            STECHAD
          </span>
          <OrganizationSwitcher />
          <Button variant="outline" onClick={() => void logout()}>
            Sign out
          </Button>
        </div>
      </header>}
      <main id="workspace-main" tabIndex={-1} className="mx-auto max-w-6xl space-y-6 p-4 md:p-8">
        <div>
          <h1 className="text-2xl font-semibold">Organization products</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Choose products for this organization. Activation does not assign
            members or grant access to HR records.
          </p>
          {data?.can_manage && <Link className="mt-3 block text-sm text-primary underline" to="/organization/billing">Manage subscriptions and billing</Link>}
          {user?.role && (
            <Link
              to="/dashboard"
              className="mt-3 inline-block text-sm text-primary underline"
            >
              Return to HR workspace
            </Link>
          )}
        </div>
        {loading && <p role="status">Loading products…</p>}
        {error && (
          <div role="alert">
            <p className="text-destructive">{error}</p>
            <Button
              variant="outline"
              onClick={() => setReload((value) => value + 1)}
            >
              Retry products
            </Button>
          </div>
        )}
        {data?.products.length === 0 && (
          <p>
            No products are available. Contact your organization administrator.
          </p>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          {data?.products.map((product) => (
            <Card key={product.product_key}>
              <CardHeader>
                <h2 className="text-xl font-semibold">{product.name}</h2>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  {product.description}
                </p>
                <p>
                  {product.status === "coming_soon"
                    ? "Coming soon"
                    : product.status !== "available"
                      ? "Unavailable"
                      : product.activation?.status === "active"
                        ? "Active"
                        : product.activation?.status === "suspended"
                          ? "Suspended by platform administration"
                          : "Not activated"}
                </p>
                {product.product_key === "hr" && (
                  <div className="flex flex-wrap gap-3">
                    {data.can_manage &&
                      !product.activation &&
                      product.status === "available" &&
                      product.self_service && (
                        <Button onClick={() => setActivate(product)}>
                          Activate {product.name}
                        </Button>
                      )}
                    {data.can_manage &&
                      product.activation?.status === "active" && (
                        <Button
                          variant="outline"
                          aria-expanded={manage === product.product_key}
                          aria-controls="product-access-panel"
                          onClick={(event) => {
                            manageTrigger.current = event.currentTarget;
                            setManage(product.product_key);
                          }}
                        >
                          Manage {product.name} access
                        </Button>
                      )}
                    {product.can_access && (
                      <Link className={buttonVariants()} to="/dashboard">
                        Open {product.name}
                      </Link>
                    )}
                    {!data.can_manage && !product.can_access && (
                      <p className="text-sm text-muted-foreground">
                        Ask an organization owner or administrator to manage
                        access.
                      </p>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
        {manage && (
          <ProductAccess
            key={manage}
            base={`${base}/${manage}`}
            onClose={() => {
              setManage(null);
              manageTrigger.current?.focus();
            }}
          />
        )}
        {activate && (
          <ReasonDialog
            requireReason={false}
            title={`Activate ${activate.name}`}
            description="Activation creates organization roles. No member, including you, receives HR access until explicitly assigned a role."
            action="Confirm activation"
            onClose={() => setActivate(null)}
            onConfirm={async () => {
              await api.post(`${base}/${activate.product_key}/activate`, {});
              setReload((value) => value + 1);
            }}
          />
        )}
      </main>
    </div>
  );
}
