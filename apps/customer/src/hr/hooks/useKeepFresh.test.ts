import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useKeepFresh } from "./useKeepFresh";

const back = () => act(async () => { document.dispatchEvent(new Event("visibilitychange")); });
const after = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });

it("reads one at a time, also when the tab comes back meanwhile", async () => {
  let answer: () => void = () => {}; const read = vi.fn(() => new Promise<void>(resolve => { answer = resolve; })); renderHook(() => useKeepFresh(true, read, 1000));
  await after(1000); expect(read).toHaveBeenCalledTimes(1); await back(); await after(5000); expect(read).toHaveBeenCalledTimes(1);
  await act(async () => answer()); await after(1000); expect(read).toHaveBeenCalledTimes(2);
});
it("reads nothing when the tab goes away, and at once when it is back", async () => {
  const read = vi.fn(), hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true); renderHook(() => useKeepFresh(true, read, 1000));
  await back(); await after(5000); expect(read).not.toHaveBeenCalled(); hidden.mockReturnValue(false); await back(); expect(read).toHaveBeenCalledTimes(1);
});
it("reads nothing more after signing out, even when the tab comes back", async () => {
  const read = vi.fn(); renderHook(() => useKeepFresh(true, read, 1000)); act(() => { window.dispatchEvent(new Event("stechad:signed-out")); });
  await back(); await after(5000); expect(read).not.toHaveBeenCalled();
});
