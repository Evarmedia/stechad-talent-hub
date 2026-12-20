// When to offer "Install STECHAD" (DESIGN.md, Installing the app). Signed-in people on a touch device,
// from their second session on, never once the app is installed or running from the home screen, and not
// again for 30 days after "Not now". Android/Chrome installs through the browser's own prompt; iOS has none,
// so it gets instructions instead.

export const DISMISS_DAYS = 30;
export const MIN_SESSIONS = 2;
const DAY = 24 * 60 * 60 * 1000;

export const keys = {
  sessions: 'stechad.install.sessions',
  dismissedAt: 'stechad.install.dismissedAt',
  installed: 'stechad.install.installed',
  counted: 'stechad.install.counted',
} as const;

export type InstallPlatform = 'android' | 'ios' | null;

// The event Chrome fires when the page can be installed; not in TypeScript's DOM types yet.
export interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

type Store = Pick<Storage, 'getItem' | 'setItem'>;

export function isStandalone(win: Pick<Window, 'matchMedia' | 'navigator'>) {
  return win.matchMedia?.('(display-mode: standalone)').matches || (win.navigator as Navigator & { standalone?: boolean }).standalone === true;
}

// iPadOS reports itself as a Mac, so a Mac with a touch screen is an iPad. In-app browsers (Facebook,
// Instagram, LinkedIn, the Google app) can't add to the home screen, so they get nothing.
export function isIOS(userAgent: string, maxTouchPoints = 0) {
  return /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
}
export function canAddToHomeScreenOnIOS(userAgent: string) {
  return !/FBAN|FBAV|Instagram|LinkedInApp|GSA\/|Line\//.test(userAgent);
}

// Counts a session once per browser tab session; only called while signed in.
export function countSession(local: Store, session: Store) {
  const current = Number(local.getItem(keys.sessions)) || 0;
  if (session.getItem(keys.counted)) return current;
  session.setItem(keys.counted, '1');
  local.setItem(keys.sessions, String(current + 1));
  return current + 1;
}

export function shouldOffer(local: Pick<Storage, 'getItem'>, now = Date.now()) {
  if (local.getItem(keys.installed)) return false;
  if ((Number(local.getItem(keys.sessions)) || 0) < MIN_SESSIONS) return false;
  const dismissedAt = Number(local.getItem(keys.dismissedAt)) || 0;
  return !dismissedAt || now - dismissedAt >= DISMISS_DAYS * DAY;
}

export const dismiss = (local: Store, now = Date.now()) => local.setItem(keys.dismissedAt, String(now));
export const markInstalled = (local: Store) => local.setItem(keys.installed, '1');

// Chrome can fire beforeinstallprompt before React mounts, so main.tsx starts listening at once and
// the banner reads the saved event when it appears.
let deferred: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

export function listenForInstallPrompt(win: Window = window) {
  win.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferred = event as BeforeInstallPromptEvent;
    notify();
  });
  win.addEventListener('appinstalled', () => {
    try { markInstalled(win.localStorage); } catch { /* storage unavailable */ }
    deferred = null;
    notify();
  });
}

export const deferredInstallPrompt = () => deferred;
export function takeInstallPrompt() { const event = deferred; deferred = null; notify(); return event; }
export function onInstallPromptChange(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }
