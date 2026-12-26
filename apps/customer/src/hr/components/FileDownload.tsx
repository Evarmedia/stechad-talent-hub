import { useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@stechad/ui/button";
import api from "@stechad/platform-client/apiService";
import { getErrorMessage } from "@stechad/platform-client/errors";
import { saveFile } from "../lib/saveFile";

// A payslip or report needs the sign-in and organization headers, so it is fetched like any other request and then saved
// as `name`. `of` tells screen readers which one. When it can't be made the server answers with a sentence, shown here.
export default function FileDownload({ path, name, of, label = "Download PDF" }: { path: string; name: string; of: string; label?: string }) {
  const [busy, setBusy] = useState(false), [failed, setFailed] = useState("");
  const download = async () => {
    setBusy(true); setFailed("");
    try { saveFile(await api.api.get(`/${path}`, { responseType: "blob" }) as unknown as Blob, name); } // the client's interceptor returns the body
    catch (cause) { setFailed(getErrorMessage(cause)); }
    finally { setBusy(false); }
  };
  return <div className="space-y-2"><Button type="button" size="sm" variant="outline" disabled={busy} aria-busy={busy} onClick={() => void download()}><Download aria-hidden="true" />{busy ? "Downloading…" : label}<span className="sr-only"> {of}</span></Button>
    {failed && <p role="alert" className="text-sm text-destructive">{failed}</p>}</div>;
}
