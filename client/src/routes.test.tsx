import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MotionConfig } from "framer-motion";
import { QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider, createMemoryRouter } from "react-router-dom";
import { Layout } from "@/components/layout/Layout";
import RouteError from "@/pages/RouteError";
import { routes } from "@/router";
import { createTestQueryClient } from "@/test/utils";
import { useLicenceStore } from "@/store/licences";

/**
 * Mounts every route.
 *
 * The home-only boot test missed an infinite render loop on /floor-plans caused
 * by a zustand selector returning a fresh array. Walking all routes is what
 * catches that class of bug, so every new route belongs in this list.
 */
const ROUTES = [
  "/",
  "/projects",
  "/projects/aranya-residence",
  "/projects/does-not-exist",
  "/turnkey",
  "/turnkey/skyline-atria",
  "/turnkey/ivory-court",
  "/turnkey/does-not-exist",
  "/floor-plans",
  "/floor-plans/fp-aranya-courtyard",
  "/floor-plans/does-not-exist",
  "/services",
  "/services/architecture",
  "/services/does-not-exist",
  "/about",
  "/journal",
  "/journal/reading-a-soil-report",
  "/journal/does-not-exist",
  "/careers",
  "/careers/senior-architect",
  "/careers/does-not-exist",
  "/contact",
  "/search",
  "/search?q=courtyard",
  "/floor-plans?category=Residential&minArea=2000",
  "/projects?type=Institutional",
  "/turnkey?status=ready-to-sell",
  "/this-route-does-not-exist",
];

function renderRoute(path: string) {
  const client = createTestQueryClient();

  // Mirrors the real tree, but on a memory router.
  const router = createMemoryRouter(
    [{ path: "/", element: <Layout />, errorElement: <RouteError />, children: routes[0]!.children! }],
    { initialEntries: [path] },
  );

  return render(
    <QueryClientProvider client={client}>
      <MotionConfig reducedMotion="always">
        <RouterProvider router={router} />
      </MotionConfig>
    </QueryClientProvider>,
  );
}

describe("every route mounts", () => {
  let errorSpy: MockInstance<(...args: unknown[]) => void>;

  beforeEach(() => {
    useLicenceStore.getState().revokeAll();
    errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    errorSpy.mockRestore();
  });

  it.each(ROUTES)("renders %s without crashing", async (path) => {
    const { container } = renderRoute(path);

    // Every page settles on real content, never the 500 boundary.
    await waitFor(
      () => {
        expect(container.querySelector("h1")).toBeTruthy();
      },
      { timeout: 6000 },
    );

    expect(screen.queryByText(/Something went wrong/i)).toBeNull();
    expect(container.querySelector(".error-code")?.textContent).not.toBe("500");

    // An update-depth loop surfaces here before it reaches a browser.
    const loop = errorSpy.mock.calls.find((args: unknown[]) =>
      String(args[0]).includes("Maximum update depth exceeded"),
    );
    expect(loop, `infinite render loop on ${path}`).toBeUndefined();
  });
});

describe("licensed state does not destabilise the marketplace", () => {
  beforeEach(() => useLicenceStore.getState().revokeAll());

  it("renders /floor-plans after a licence is granted", async () => {
    useLicenceStore.getState().grant({
      planId: "fp-skyline-studio",
      tier: "personal",
      buyer: "Demo User",
      email: "demo@example.com",
      licenceId: "IND-LIC-TEST01",
      purchasedAt: new Date().toISOString(),
    });

    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const { container } = renderRoute("/floor-plans");

    await waitFor(() => expect(container.querySelector(".plan-card")).toBeTruthy(), {
      timeout: 6000,
    });

    expect(container.querySelector(".fp-lock-badge--owned")).toBeTruthy();
    expect(
      errorSpy.mock.calls.find((args: unknown[]) =>
        String(args[0]).includes("Maximum update depth"),
      ),
    ).toBeUndefined();

    errorSpy.mockRestore();
    useLicenceStore.getState().revokeAll();
  });
});
