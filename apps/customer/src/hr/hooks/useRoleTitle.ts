import { useAuthContext } from "../../hooks/useAuthContext";
import { plural, roleTitle, type StandardRole } from "../lib/permissions";

// The organization's own name for a standard HR role: title("talent"), or title("talent", true) for several people.
export function useRoleTitle() {
  const { user } = useAuthContext();
  return (role: StandardRole, many = false) => many ? plural(roleTitle(user, role)) : roleTitle(user, role);
}
