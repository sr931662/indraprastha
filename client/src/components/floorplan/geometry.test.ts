import { describe, expect, it } from "vitest";
import { buildGeometry, legibleRoomCount, resolveLayers, PAID_LAYERS } from "./geometry";
import { floorPlans } from "@/data/catalog";

const plans = floorPlans;

describe("plan layout", () => {
  it("fills the envelope exactly with no overlaps", () => {
    for (const plan of plans) {
      const geo = buildGeometry(plan, { locked: false });
      const area = geo.rooms.reduce((sum, r) => sum + r.rect.w * r.rect.d, 0);
      expect(area).toBeCloseTo(plan.dim.w * plan.dim.d, 4);
    }
  });

  it("keeps every room inside the envelope and above a usable size", () => {
    for (const plan of plans) {
      const geo = buildGeometry(plan, { locked: false });
      for (const room of geo.rooms) {
        expect(room.rect.x).toBeGreaterThanOrEqual(-0.001);
        expect(room.rect.y).toBeGreaterThanOrEqual(-0.001);
        expect(room.rect.x + room.rect.w).toBeLessThanOrEqual(plan.dim.w + 0.001);
        expect(room.rect.y + room.rect.d).toBeLessThanOrEqual(plan.dim.d + 0.001);
        expect(room.box.w).toBeGreaterThan(0);
        expect(room.box.d).toBeGreaterThan(0);
      }
    }
  });

  it("is deterministic for a given plan", () => {
    const plan = plans[0]!;
    const a = buildGeometry(plan, { locked: false });
    const b = buildGeometry(plan, { locked: false });
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it("produces one room geometry per room", () => {
    for (const plan of plans) {
      expect(buildGeometry(plan, { locked: false }).rooms).toHaveLength(plan.rooms.length);
    }
  });
});

describe("content protection", () => {
  it("withholds every room name except the sample", () => {
    for (const plan of plans) {
      const geo = buildGeometry(plan, { locked: true });
      expect(legibleRoomCount(geo)).toBe(1);

      const legible = geo.rooms.find((r) => r.name);
      expect(legible?.index).toBe(plan.sampleRoom);
      expect(legible?.name).toBe(plan.rooms[plan.sampleRoom]!.n);
    }
  });

  it("emits no dimensions at all while locked", () => {
    for (const plan of plans) {
      const geo = buildGeometry(plan, { locked: true });
      expect(geo.dimensions).toHaveLength(0);
    }
  });

  it("emits no doors, windows, electrical or plumbing while locked", () => {
    for (const plan of plans) {
      const geo = buildGeometry(plan, { locked: true });
      expect(geo.doors).toHaveLength(0);
      expect(geo.windows).toHaveLength(0);
      expect(geo.electrical).toHaveLength(0);
      expect(geo.plumbing).toHaveLength(0);
    }
  });

  it("shows furniture only for the sample room while locked", () => {
    for (const plan of plans) {
      const geo = buildGeometry(plan, { locked: true });
      for (const group of geo.furniture) {
        expect(group.roomIndex).toBe(plan.sampleRoom);
      }
    }
  });

  it("cannot be unlocked by asking for paid layers", () => {
    // Simulates a tampered client forcing every layer on.
    const forced = Object.fromEntries(PAID_LAYERS.map((k) => [k, true]));
    for (const plan of plans) {
      const geo = buildGeometry(plan, { locked: true, layers: forced });
      expect(geo.dimensions).toHaveLength(0);
      expect(geo.doors).toHaveLength(0);
      expect(geo.electrical).toHaveLength(0);
      expect(legibleRoomCount(geo)).toBe(1);
    }
  });

  it("resolveLayers gates paid layers off for a locked viewer", () => {
    const layers = resolveLayers(true, { dimensions: true, furniture: true, electrical: true });
    for (const key of PAID_LAYERS) expect(layers[key]).toBe(false);
    expect(layers.walls).toBe(true);
  });

  it("reveals everything once unlocked", () => {
    for (const plan of plans) {
      const geo = buildGeometry(plan, { locked: false });
      expect(legibleRoomCount(geo)).toBeGreaterThan(1);
      expect(geo.dimensions.length).toBeGreaterThanOrEqual(2);
      expect(geo.doors.length).toBe(plan.rooms.length);
    }
  });

  it("thumbnails leak nothing at all", () => {
    for (const plan of plans) {
      const geo = buildGeometry(plan, { locked: true, thumb: true });
      expect(legibleRoomCount(geo)).toBe(0);
      expect(geo.dimensions).toHaveLength(0);
      expect(geo.doors).toHaveLength(0);
      expect(geo.furniture).toHaveLength(0);
    }
  });
});
