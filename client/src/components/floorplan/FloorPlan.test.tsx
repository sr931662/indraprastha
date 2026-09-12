import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { FloorPlanDrawing } from "./FloorPlan";
import { PAID_LAYERS } from "./geometry";
import { floorPlans } from "@/data/catalog";

const plan = floorPlans[0]!;

/**
 * These assertions run against the rendered DOM, not the geometry — they are
 * what a visitor could actually reach with devtools open.
 */
describe("FloorPlanDrawing — rendered protection", () => {
  it("does not put withheld room names in the DOM", () => {
    const { container } = render(<FloorPlanDrawing plan={plan} locked />);
    // Scoped to the label layer: the plan's own title legitimately appears in
    // the aria-label and title block, and can share a word with a room name.
    const labels = container.querySelector(".fp-labels")?.textContent?.toUpperCase() ?? "";

    plan.rooms.forEach((room, index) => {
      if (index === plan.sampleRoom) return;
      expect(labels).not.toContain(room.n.toUpperCase());
    });

    // Every withheld room renders as a bare number instead.
    const redacted = container.querySelectorAll(".fp-redacted");
    expect(redacted.length).toBeGreaterThan(0);
    redacted.forEach((node) => expect(node.textContent).toMatch(/^\d+$/));
  });

  it("shows the sample room so quality is judgeable", () => {
    const { container } = render(<FloorPlanDrawing plan={plan} locked />);
    const labels = container.querySelector(".fp-labels")?.textContent?.toUpperCase() ?? "";
    expect(labels).toContain(plan.rooms[plan.sampleRoom]!.n.toUpperCase());
    expect(container.querySelector(".fp-sample")).toBeTruthy();
  });

  it("renders no dimension text beyond the sample room", () => {
    const { container } = render(<FloorPlanDrawing plan={plan} locked />);
    const dims = container.innerHTML.match(/[0-9]+'(-[0-9]+")? × /g) ?? [];
    expect(dims).toHaveLength(1);
  });

  it("renders no door, window, electrical or plumbing geometry while locked", () => {
    const { container } = render(<FloorPlanDrawing plan={plan} locked />);
    expect(container.querySelector(".fp-door")).toBeNull();
    expect(container.querySelector(".fp-open")).toBeNull();
    expect(container.querySelector(".fp-elec")).toBeNull();
    expect(container.querySelector(".fp-plumb")).toBeNull();
  });

  it("ignores a caller that forces every paid layer on", () => {
    const forced = Object.fromEntries(PAID_LAYERS.map((k) => [k, true]));
    const { container } = render(<FloorPlanDrawing plan={plan} locked layers={forced} />);

    expect(container.querySelector(".fp-door")).toBeNull();
    expect(container.querySelector(".fp-dim")).toBeNull();
    expect(container.querySelector(".fp-elec")).toBeNull();

    const labels = container.querySelector(".fp-labels")?.textContent?.toUpperCase() ?? "";
    plan.rooms.forEach((room, index) => {
      if (index === plan.sampleRoom) return;
      expect(labels).not.toContain(room.n.toUpperCase());
    });
  });

  it("labels the preview for assistive tech", () => {
    const { container } = render(<FloorPlanDrawing plan={plan} locked />);
    const label = container.querySelector("svg")?.getAttribute("aria-label") ?? "";
    expect(label).toContain("Locked preview");
    expect(label).toContain("withheld");
  });

  it("reveals everything once unlocked", () => {
    const { container } = render(<FloorPlanDrawing plan={plan} locked={false} />);
    const labels = container.querySelector(".fp-labels")?.textContent?.toUpperCase() ?? "";

    const shown = plan.rooms.filter((room) => labels.includes(room.n.toUpperCase()));
    expect(shown.length).toBeGreaterThan(1);

    expect(container.querySelector(".fp-door")).toBeTruthy();
    expect(container.querySelector(".fp-dim")).toBeTruthy();
    expect(container.querySelector(".fp-sample")).toBeNull();
  });

  it("renders a thumbnail with no text at all", () => {
    const { container } = render(<FloorPlanDrawing plan={plan} locked thumb />);
    expect(container.querySelector(".fp-room")).toBeNull();
    expect(container.querySelector(".fp-dim")).toBeNull();
    expect(container.querySelector(".fp-title")).toBeNull();
  });

  it("draws walls and rooms in every mode", () => {
    for (const locked of [true, false]) {
      const { container } = render(<FloorPlanDrawing plan={plan} locked={locked} />);
      const rooms = container.querySelectorAll(".fp-walls rect");
      // envelope + one rect per room
      expect(rooms.length).toBe(plan.rooms.length + 1);
    }
  });
});
