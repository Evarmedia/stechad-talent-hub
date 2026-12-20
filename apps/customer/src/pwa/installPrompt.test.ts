import { describe, expect, it } from "vitest";
import { canAddToHomeScreenOnIOS, countSession, dismiss, isIOS, isStandalone, keys, markInstalled, shouldOffer } from "./installPrompt";

const DAY = 24 * 60 * 60 * 1000;
const now = Date.UTC(2026, 11, 19);

describe("install offer rules", () => {
  it("counts each browser tab session once", () => {
    expect(countSession(localStorage, sessionStorage)).toBe(1);
    expect(countSession(localStorage, sessionStorage)).toBe(1);
    sessionStorage.clear();
    expect(countSession(localStorage, sessionStorage)).toBe(2);
  });

  it("offers from the second session on", () => {
    expect(shouldOffer(localStorage, now)).toBe(false);
    localStorage.setItem(keys.sessions, "1");
    expect(shouldOffer(localStorage, now)).toBe(false);
    localStorage.setItem(keys.sessions, "2");
    expect(shouldOffer(localStorage, now)).toBe(true);
  });

  it("stays quiet for 30 days after Not now, then may offer again", () => {
    localStorage.setItem(keys.sessions, "5");
    dismiss(localStorage, now);
    expect(shouldOffer(localStorage, now + 29 * DAY)).toBe(false);
    expect(shouldOffer(localStorage, now + 30 * DAY)).toBe(true);
  });

  it("never offers once installed", () => {
    localStorage.setItem(keys.sessions, "5");
    markInstalled(localStorage);
    expect(shouldOffer(localStorage, now + 365 * DAY)).toBe(false);
  });

  it("recognises the home-screen app on Android and iOS", () => {
    const matching = (matches: boolean) => (() => ({ matches })) as unknown as Window["matchMedia"];
    expect(isStandalone({ matchMedia: matching(true), navigator: {} as Navigator })).toBe(true);
    expect(isStandalone({ matchMedia: matching(false), navigator: { standalone: true } as unknown as Navigator })).toBe(true);
    expect(isStandalone({ matchMedia: matching(false), navigator: {} as Navigator })).toBe(false);
  });

  it("recognises iPhones and iPads, but not in-app browsers", () => {
    const safari = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Version/17.5 Mobile/15E148 Safari/604.1";
    const ipad = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/17.5 Safari/605.1.15";
    expect(isIOS(safari)).toBe(true);
    expect(isIOS(ipad, 5)).toBe(true);
    expect(isIOS(ipad, 0)).toBe(false);
    expect(isIOS("Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/131 Mobile Safari/537.36")).toBe(false);
    expect(canAddToHomeScreenOnIOS(safari)).toBe(true);
    expect(canAddToHomeScreenOnIOS(`${safari} [FBAN/FBIOS;FBAV/450.0]`)).toBe(false);
    expect(canAddToHomeScreenOnIOS(`${safari} Instagram 320.0`)).toBe(false);
  });
});
