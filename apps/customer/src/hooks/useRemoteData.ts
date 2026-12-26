import { useCallback, useEffect, useRef, useState } from "react";
import apiService from "@stechad/platform-client/apiService";
import { getErrorMessage } from "@stechad/platform-client/errors";
export function useRemoteData<T>(endpoint: string | null, params: Record<string, unknown> = {}) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(""), [code, setCode] = useState(""); // the server's code for the error, when it gave one
  const [revision, setRevision] = useState(0);
  const latest = useRef(0);
  const key = JSON.stringify(params);
  const reload = useCallback(() => setRevision((value) => value + 1), []);
  // Only the read that was asked for last counts. An older one can answer after it, with things as they were before a change.
  const read = useCallback(async () => {
    if (!endpoint) return;
    const current = ++latest.current;
    try { const response = await apiService.get(endpoint, JSON.parse(key)); if (latest.current === current) { setData(response.data); setError(""); } }
    catch (cause) { if (latest.current === current) { setError(getErrorMessage(cause)); setCode((cause as { code?: string } | null)?.code || ""); } }
    finally { if (latest.current === current) setLoading(false); }
  }, [endpoint, key]);
  useEffect(() => {
    if (!endpoint) { setData(null); setLoading(false); return; }
    setLoading(true); setError(""); void read();
    return () => { ++latest.current; };
  }, [endpoint, read, revision]);
  // `refresh` reads the same thing again without a loading state, to follow something that changes by itself. What is shown stays when it fails.
  return { data, loading, error, code, reload, refresh: read };
}
