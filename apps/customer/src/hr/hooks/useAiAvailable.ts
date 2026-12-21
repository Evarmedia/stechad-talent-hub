import { useEffect, useState } from "react";
import api from "@stechad/platform-client/apiService";
import { useAuthContext } from "../../hooks/useAuthContext";

// Whether the active organization's plan includes AI and the organization hasn't turned it off.
// False until known, and on any error: without the status, forms simply work without AI.
export function useAiAvailable() {
  const { activeOrganizationId } = useAuthContext();
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    let current = true; setAvailable(false);
    if (activeOrganizationId) void api.get(`organizations/${encodeURIComponent(activeOrganizationId)}/ai`)
      .then(response => { if (current) setAvailable(Boolean(response.data.included && response.data.enabled)); })
      .catch(() => {});
    return () => { current = false; };
  }, [activeOrganizationId]);
  return { available, organizationId: activeOrganizationId };
}
