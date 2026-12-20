import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import InstallPrompt, { SHOW_DELAY_MS } from "./InstallPrompt";
import { keys, listenForInstallPrompt } from "./installPrompt";

const auth = vi.hoisted(() => ({ user: { id: "u1" } as unknown }));
vi.mock("../hooks/useAuthContext", () => ({ useAuthContext: () => ({ user: auth.user }) }));

const ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Version/17.5 Mobile/15E148 Safari/604.1";

function device({ userAgent = ANDROID, coarse = true, standalone = false } = {}) {
  vi.spyOn(navigator, "userAgent", "get").mockReturnValue(userAgent);
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: query === "(pointer: coarse)" ? coarse : query === "(display-mode: standalone)" ? standalone : false,
    media: query, addEventListener: vi.fn(), removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia;
}

function fireInstallable() {
  const event = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
    prompt: vi.fn().mockResolvedValue(undefined),
    userChoice: Promise.resolve({ outcome: "accepted" as const }),
  });
  act(() => { window.dispatchEvent(event); });
  return event;
}

const show = (path = "/workspace") => render(<MemoryRouter initialEntries={[path]}><InstallPrompt /></MemoryRouter>);
const wait = () => act(() => { vi.advanceTimersByTime(SHOW_DELAY_MS); });

beforeAll(() => listenForInstallPrompt(window));
beforeEach(() => { vi.useFakeTimers(); auth.user = { id: "u1" }; localStorage.setItem(keys.sessions, "1"); });
afterEach(() => { act(() => { window.dispatchEvent(new Event("appinstalled")); }); vi.useRealTimers(); });

describe("InstallPrompt", () => {
  it("offers Install on Android from the second session, after a short wait", async () => {
    device();
    const event = fireInstallable();
    show();
    expect(screen.queryByRole("region", { name: "Install STECHAD" })).toBeNull();
    wait();
    fireEvent.click(screen.getByRole("button", { name: "Install" }));
    await act(async () => {});
    expect(event.prompt).toHaveBeenCalled();
    expect(localStorage.getItem(keys.installed)).toBe("1");
    expect(screen.queryByRole("region", { name: "Install STECHAD" })).toBeNull();
  });

  it("does not offer in the first session", () => {
    localStorage.clear();
    device(); fireInstallable(); show(); wait();
    expect(screen.queryByRole("region", { name: "Install STECHAD" })).toBeNull();
  });

  it("gives iPhone users Add to Home Screen instructions", () => {
    device({ userAgent: IPHONE }); show(); wait();
    expect(screen.getByRole("region", { name: "Install STECHAD" })).toHaveTextContent("Add to Home Screen");
    expect(screen.queryByRole("button", { name: "Install" })).toBeNull();
  });

  it("Not now hides it and remembers the dismissal", () => {
    device({ userAgent: IPHONE }); show(); wait();
    fireEvent.click(screen.getByRole("button", { name: "Not now" }));
    expect(screen.queryByRole("region", { name: "Install STECHAD" })).toBeNull();
    expect(Number(localStorage.getItem(keys.dismissedAt))).toBeGreaterThan(0);
  });

  it("stays away when signed out, on desktop, on talent pages and inside the installed app", () => {
    auth.user = null;
    device({ userAgent: IPHONE }); const signedOut = show(); wait();
    expect(screen.queryByRole("region")).toBeNull(); signedOut.unmount();

    auth.user = { id: "u1" };
    device({ coarse: false }); fireInstallable(); const desktop = show(); wait();
    expect(screen.queryByRole("region")).toBeNull(); desktop.unmount();

    device({ userAgent: IPHONE }); const talent = show("/talent/kora"); wait();
    expect(screen.queryByRole("region")).toBeNull(); talent.unmount();

    device({ userAgent: IPHONE, standalone: true }); show(); wait();
    expect(screen.queryByRole("region")).toBeNull();
    expect(localStorage.getItem(keys.installed)).toBe("1");
  });
});
