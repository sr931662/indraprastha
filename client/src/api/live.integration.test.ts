// @vitest-environment node
//
// Node, not jsdom: jsdom enforces CORS against its own synthetic origin
// (localhost:3000), which the server rightly does not allow, so every request
// would fail with a network error that says nothing about the real wiring. The
// browser origin that matters is localhost:5173, and that one is allowed.

/**
 * Live integration: the real client API layer against the real FastAPI server.
 *
 * This is the only test that proves the two halves are actually wired together.
 * Everything else in the suite runs against the bundled mock adapter, which by
 * construction can never disagree with the client's own types — so it would
 * still pass with the backend switched off, misconfigured, or serving a
 * different shape entirely.
 *
 * It is skipped automatically unless the API is reachable, so `npm test` stays
 * green with nothing running. To run it:
 *
 *     cd server && uvicorn app.main:app --port 8000
 *     cd client && npx vitest run src/api/live.integration.test.ts
 */
import { beforeAll, describe, expect, it, vi } from "vitest";

// Read through import.meta.env rather than process.env: the client tsconfig
// has no node types, and this is the same channel the app itself uses.
const BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? "http://127.0.0.1:8000/api";

let reachable = false;

beforeAll(async () => {
  try {
    const response = await fetch(`${BASE}/health`, {
      signal: AbortSignal.timeout(3000),
    });
    reachable = response.ok;
  } catch {
    reachable = false;
  }

  if (!reachable) {
    console.warn(`\n  [skipped] no API at ${BASE} — start the server to run these.\n`);
  }
});

/** Import the API layer with mocks forced off, exactly as production builds it. */
async function liveApi() {
  vi.stubEnv("VITE_USE_MOCKS", "false");
  vi.stubEnv("VITE_API_BASE_URL", BASE);
  vi.resetModules();
  return import("./index");
}

describe("client ↔ server", () => {
  it("fetches projects through the real API layer", async () => {
    if (!reachable) return;
    const { projectsApi } = await liveApi();

    const projects = await projectsApi.list();
    expect(projects.length).toBeGreaterThan(0);

    // The field names the components destructure, served by FastAPI.
    const [first] = projects;
    expect(first).toBeDefined();
    expect(first!.id).toBeTruthy();
    expect(first!.servicesUsed).toBeInstanceOf(Array);
    expect(typeof first!.year).toBe("number");
  });

  it("applies a filter server-side, not in the browser", async () => {
    if (!reachable) return;
    const { turnkeyApi } = await liveApi();

    const all = await turnkeyApi.list();
    const ready = await turnkeyApi.list({ status: ["ready-to-sell"] });

    expect(ready.length).toBeGreaterThan(0);
    expect(ready.length).toBeLessThanOrEqual(all.length);
    expect(ready.every((p) => p.status === "ready-to-sell")).toBe(true);
  });

  it("receives a redacted floor plan while unlicensed", async () => {
    if (!reachable) return;
    const { plansApi } = await liveApi();

    const [plan] = await plansApi.list();
    expect(plan).toBeDefined();

    const detail = await plansApi.byId(plan!.id);
    const named = detail.rooms.filter((room) => room.n);

    // Exactly one sample room is legible; the rest arrive as bare areas.
    expect(named).toHaveLength(1);
    expect(detail.rooms.length).toBeGreaterThan(1);
  });

  it("unlocks the plan after a real purchase", async () => {
    if (!reachable) return;
    const { plansApi } = await liveApi();

    const [plan] = await plansApi.list();
    const licence = await plansApi.purchase({
      planId: plan!.id,
      tier: "commercial",
      name: "Integration Test",
      email: `integration-${Date.now()}@example.com`,
    });

    expect(licence.licenceId).toMatch(/^IND-LIC-/);
    expect(licence.email).toBeTruthy();

    const unlocked = await plansApi.byId(plan!.id, licence);
    expect(unlocked.rooms.every((room) => room.n)).toBe(true);
  });

  it("builds the facet lists the listing pages render", async () => {
    if (!reachable) return;
    const { metaApi } = await liveApi();

    const facets = await metaApi.facets();
    expect(facets.projects.total).toBeGreaterThan(0);
    expect(facets.plans.categories.length).toBeGreaterThan(0);
  });

  it("submits an enquiry and gets a real reference back", async () => {
    if (!reachable) return;
    const { contactApi } = await liveApi();

    const result = await contactApi.enquire({
      name: "Integration Test",
      email: "integration@example.com",
      phone: "+91 98100 00000",
      enquiryType: "General Enquiry",
      message: "Submitted by the live integration test to verify the wiring.",
    });

    expect(result.reference).toMatch(/^LEAD-/);
  });
});
