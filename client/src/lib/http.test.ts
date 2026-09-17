/**
 * HTTP layer guards.
 *
 * The HTML-response case is not hypothetical: a Cloudflare Pages deploy with no
 * backend answered `/api/projects` with `200 text/html` (the SPA fallback), and
 * the app crashed several layers away with "(data ?? []).filter is not a
 * function" — an error naming a component that had done nothing wrong.
 */
import MockAdapter from "axios-mock-adapter";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { ApiError, get, http } from "./http";

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(http);
});

afterEach(() => {
  mock.restore();
});

describe("non-JSON success responses", () => {
  it("rejects an HTML body served with 200", async () => {
    mock.onGet("/projects").reply(200, "<!doctype html><title>SPA</title>", {
      "content-type": "text/html; charset=utf-8",
    });

    await expect(get("/projects")).rejects.toBeInstanceOf(ApiError);
  });

  it("names the cause instead of failing downstream", async () => {
    mock.onGet("/projects").reply(200, "<!doctype html>", {
      "content-type": "text/html; charset=utf-8",
    });

    await expect(get("/projects")).rejects.toThrow(/VITE_API_BASE_URL|VITE_USE_MOCKS/);
  });

  it("still accepts ordinary JSON", async () => {
    mock.onGet("/projects").reply(200, [{ id: "a" }], {
      "content-type": "application/json",
    });

    await expect(get("/projects")).resolves.toEqual([{ id: "a" }]);
  });
});

describe("array query parameters", () => {
  it("repeats the key rather than using [] suffixes", async () => {
    // FastAPI reads `status[]=a` as a parameter literally named "status[]" and
    // silently ignores it, returning an unfiltered list.
    let requestedUrl = "";
    mock.onGet(/\/turnkey/).reply((config) => {
      requestedUrl = http.getUri(config);
      return [200, [], { "content-type": "application/json" }];
    });

    await get("/turnkey", { params: { status: ["ready-to-sell", "sold-out"] } });

    expect(requestedUrl).toContain("status=ready-to-sell");
    expect(requestedUrl).toContain("status=sold-out");
    expect(requestedUrl).not.toContain("status%5B%5D");
    expect(requestedUrl).not.toContain("status[]");
  });
});
