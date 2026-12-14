import axios from "axios";
import { afterEach, describe, expect, it } from "vitest";
import { apiService } from "./apiService";

const BASE = "https://backend.example.test/api";
const original = { adapter: apiService.api.defaults.adapter, baseURL: apiService.api.defaults.baseURL };
afterEach(() => Object.assign(apiService.api.defaults, original));

const capture = () => {
  const urls: string[] = [];
  apiService.api.defaults.baseURL = BASE;
  apiService.api.defaults.adapter = async (config) => {
    urls.push(axios.getUri(config));
    return { data: { success: true }, status: 200, statusText: "OK", headers: {}, config };
  };
  return urls;
};

describe("apiService request paths", () => {
  it("sends a path with a leading slash to the backend, not to a host named after the path", async () => {
    const urls = capture();
    await apiService.post("/auth/accept-invite/abc", {});
    await apiService.request("//auth/accept-invite/abc", { method: "POST" });
    expect(urls).toEqual([`${BASE}/auth/accept-invite/abc`, `${BASE}/auth/accept-invite/abc`]);
  });

  it("keeps ordinary paths unchanged", async () => {
    const urls = capture();
    await apiService.post("auth/login", {});
    await apiService.get("notifications", {}, "1");
    expect(urls).toEqual([`${BASE}/auth/login`, `${BASE}/notifications/1`]);
  });
});
