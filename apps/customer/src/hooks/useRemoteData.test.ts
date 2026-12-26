import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import apiService from "@stechad/platform-client/apiService";
import { useRemoteData } from "./useRemoteData";

afterEach(() => { vi.restoreAllMocks(); });
// Every read waits until the test answers it, in any order.
const ask = () => {
  const answers: { ok: (data: string) => Promise<void>; no: () => Promise<void> }[] = [];
  vi.spyOn(apiService, "get").mockImplementation(() => new Promise((resolve, reject) => { answers.push({ ok: data => act(async () => resolve({ data } as never)), no: () => act(async () => reject(new Error("Offline"))) }); }));
  return { answers, view: renderHook(() => useRemoteData<string>("things")).result };
};
it("ignores an answer that is older than the last one asked for", async () => {
  const { answers, view } = ask(); await answers[0].ok("first"); expect(view.current.data).toBe("first");
  act(() => { void view.current.refresh(); void view.current.refresh(); }); await answers[2].ok("newest"); await answers[1].ok("older"); expect(view.current.data).toBe("newest");
  act(() => { void view.current.refresh(); void view.current.refresh(); }); await answers[4].ok("newer still"); await answers[3].no(); expect(view.current).toMatchObject({ data: "newer still", error: "" });
});
it("is still loading until the last one asked for has answered", async () => {
  const { answers, view } = ask(); act(() => { void view.current.refresh(); }); await answers[0].ok("older"); expect(view.current).toMatchObject({ data: null, loading: true });
  await answers[1].ok("newest"); await waitFor(() => expect(view.current).toMatchObject({ data: "newest", loading: false }));
});
