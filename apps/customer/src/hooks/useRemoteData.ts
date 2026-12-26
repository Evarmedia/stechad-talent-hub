import { useCallback, useEffect, useRef, useState } from "react";
import apiService from "@stechad/platform-client/apiService";
import { getErrorMessage } from "@stechad/platform-client/errors";
export function useRemoteData<T>(endpoint: string | null, params: Record<string, unknown> = {}) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(""), [code, setCode] = useState(""); // the server's code for the error, when it gave one
  const [revision, setRevision] = useState(0);
  const version = useRef(0);
  const key = JSON.stringify(params);
  const fail = (cause: unknown) => { setError(getErrorMessage(cause)); setCode((cause as { code?: string } | null)?.code || ""); };
  const reload = useCallback(() => setRevision((value) => value + 1), []);
  useEffect(() => {
    const current = ++version.current;
    if (!endpoint) { setData(null); setLoading(false); return; }
    setLoading(true); setError("");
    void apiService.get(endpoint, JSON.parse(key)).then((response) => {
      if (version.current === current) setData(response.data);
    }).catch((cause: unknown) => { if (version.current === current) fail(cause); })
      .finally(() => { if (version.current === current) setLoading(false); });
    return () => { ++version.current; };
  }, [endpoint, key, revision]);
  // Reads the same thing again without a loading state, to follow something that changes by itself. What is shown stays when it fails.
  const refresh = useCallback(async () => {
    if (!endpoint) return;
    const current = version.current;
    try { const response = await apiService.get(endpoint, JSON.parse(key)); if (version.current === current) { setData(response.data); setError(""); } }
    catch (cause) { if (version.current === current) fail(cause); }
  }, [endpoint, key]);
  return { data, loading, error, code, reload, refresh };
}
