import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { Share, X } from "lucide-react";
import { Button } from "@stechad/ui/button";
import { useAuthContext } from "../hooks/useAuthContext";
import {
  canAddToHomeScreenOnIOS, countSession, deferredInstallPrompt, dismiss, isIOS, isStandalone, markInstalled,
  onInstallPromptChange, shouldOffer, takeInstallPrompt, type InstallPlatform,
} from "./installPrompt";

// Waits a moment after the page settles so the offer never competes with what the person came to do.
export const SHOW_DELAY_MS = 5000;

function platformNow(): InstallPlatform {
  if (isIOS(navigator.userAgent, navigator.maxTouchPoints)) return canAddToHomeScreenOnIOS(navigator.userAgent) ? "ios" : null;
  return deferredInstallPrompt() ? "android" : null;
}

// A quiet card at the bottom of the screen offering to install the app (DESIGN.md, Installing the app).
export default function InstallPrompt() {
  const { user } = useAuthContext();
  const { pathname } = useLocation();
  const [eligible, setEligible] = useState(false);
  const [platform, setPlatform] = useState<InstallPlatform>(null);
  const [visible, setVisible] = useState(false);
  // Organization talent pages are drawn in the organization's own theme: no STECHAD offer there.
  const onTalentPage = pathname.startsWith("/talent/");

  useEffect(() => {
    if (!user) { setEligible(false); return; }
    try {
      if (isStandalone(window)) { markInstalled(localStorage); return; }
      if (!window.matchMedia?.("(pointer: coarse)").matches) return;
      countSession(localStorage, sessionStorage);
      setEligible(shouldOffer(localStorage));
    } catch { /* storage unavailable: never offer */ }
  }, [user]);

  useEffect(() => {
    if (!eligible) return;
    const update = () => setPlatform(platformNow());
    update();
    return onInstallPromptChange(update);
  }, [eligible]);

  useEffect(() => {
    if (!eligible || !platform || onTalentPage) { setVisible(false); return; }
    const timer = window.setTimeout(() => setVisible(true), SHOW_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [eligible, platform, onTalentPage]);

  if (!visible || !platform) return null;

  const notNow = () => { try { dismiss(localStorage); } catch { /* ignore */ } setEligible(false); };
  const install = async () => {
    const event = takeInstallPrompt();
    if (!event) return;
    await event.prompt();
    const { outcome } = await event.userChoice;
    try { if (outcome === "accepted") markInstalled(localStorage); else dismiss(localStorage); } catch { /* ignore */ }
    setEligible(false);
  };

  return (
    <section
      aria-label="Install STECHAD"
      className="fixed inset-x-4 z-40 mx-auto flex max-w-md items-start gap-3 rounded-lg border border-border bg-background p-4 shadow-smooth"
      style={{ bottom: "calc(1rem + env(safe-area-inset-bottom))" }}
    >
      <img src="/icons/icon-192.png" alt="" width={40} height={40} className="h-10 w-10 shrink-0 rounded-md border border-border" />
      <div className="min-w-0 flex-1 space-y-1">
        <p className="text-sm font-semibold text-foreground">Install STECHAD</p>
        {platform === "ios" ? (
          <p className="text-sm text-muted-foreground">
            Tap <Share aria-label="Share" className="inline h-4 w-4 align-text-bottom" /> Share, then <strong className="font-medium text-foreground">Add to Home Screen</strong>.
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">Open your workspace from your home screen, like any other app.</p>
        )}
        <div className="flex gap-2 pt-2">
          {platform === "android" && <Button size="sm" onClick={install}>Install</Button>}
          <Button size="sm" variant="ghost" onClick={notNow}>Not now</Button>
        </div>
      </div>
      <Button size="icon" variant="ghost" className="-mr-2 -mt-2 h-8 w-8 shrink-0" aria-label="Close" onClick={notNow}>
        <X className="h-4 w-4" />
      </Button>
    </section>
  );
}
