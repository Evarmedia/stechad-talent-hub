import { useEffect, useState } from "react";
import api from "@stechad/platform-client/apiService";
import { useAuthContext } from "../../hooks/useAuthContext";

// Whether AI is on for the active organization: in its plan, not turned off by the organization, and STECHAD's master switch on. A reached spend cap keeps the buttons; requests then say AI is paused.
// False until known, and on any error: without the status, forms simply work without AI.
export function useAiAvailable() {
  const { activeOrganizationId } = useAuthContext();
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    let current = true; setAvailable(false);
    if (activeOrganizationId) void api.get(`organizations/${encodeURIComponent(activeOrganizationId)}/ai`)
      .then(response => { if (current) setAvailable(Boolean(response.data.included && response.data.enabled && response.data.platform_enabled)); })
      .catch(() => {});
    return () => { current = false; };
  }, [activeOrganizationId]);
  return { available, organizationId: activeOrganizationId };
}
