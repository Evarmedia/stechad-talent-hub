export type Product = {
  product_key: string;
  name: string;
  description?: string;
  status: string;
  self_service?: boolean;
  template_version?: number;
  activation: null | { status: string };
  assignment?: null | { status: string };
  can_access?: boolean;
  access_reason?: string | null;
  access_role?: string | null;
  subscription?: null | { plan_name: string; status: string; can_access: boolean; seats_used: number; seat_quantity: number | null; period_end: string; trial_end?: string | null };
};
export type Role = {
  role_id: string;
  role_key: string;
  name: string;
  description?: string;
  permission_keys: string[];
  template_key?: string;
  template_version?: number;
};
export type Access = {
  roles: Role[];
  assignments: { membership_id: string; role_id: string; status: string }[];
  members: {
    membership_id: string;
    email: string;
    first_name?: string;
    last_name?: string;
    status: string;
  }[];
  permissions: { permission_key: string; name: string }[];
  can_manage: boolean;
};
export const selectClass =
  "cursor-pointer h-10 max-w-full rounded-md border bg-background px-3 text-sm hover:border-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed";
