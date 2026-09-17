import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { Hero } from "./Hero";
import { useHeroIntro } from "./useHeroIntro";

/** Force the media query to report a reduced-motion preference. */
function prefersReduced(reduce: boolean) {
  vi.stubGlobal(
    "matchMedia",
    (query: string) =>
      ({
        matches: reduce && query.includes("reduce"),
        media: query,
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      }) as unknown as MediaQueryList,
  );
}

function Harness() {
  useHeroIntro();
  return <Hero />;
}

describe("prefers-reduced-motion", () => {
  beforeEach(() => document.documentElement.classList.remove("intro-pending", "intro-play", "intro-done"));

  it("never adds the classes the entrance is scoped to", () => {
    prefersReduced(true);
    render(
      <MemoryRouter>
        <Harness />
      </MemoryRouter>,
    );

    // Every animation rule in hero.css lives under .intro-play, so its absence
    // is exactly what "show the finished hero immediately" means.
    expect(document.documentElement.classList.contains("intro-play")).toBe(false);
    expect(document.documentElement.classList.contains("intro-pending")).toBe(false);
    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
  });

  it("plays the drawing rather than leaving it hidden", () => {
    prefersReduced(true);
    const { container } = render(
      <MemoryRouter>
        <Harness />
      </MemoryRouter>,
    );
    expect(container.querySelector(".iea-hero__elev")?.className).toContain("elev-play");
  });

  it("stages the entrance when motion is allowed", () => {
    prefersReduced(false);
    render(
      <MemoryRouter>
        <Harness />
      </MemoryRouter>,
    );
    expect(document.documentElement.classList.contains("intro-pending")).toBe(true);
  });
});
