import { describe, expect, it } from "vitest";
import {
  getFacets,
  listJobs,
  listPlans,
  listProjects,
  listTurnkey,
  purchaseLicence,
  search,
} from "./mock";
import { completedProjects, floorPlans, turnkeyProjects } from "@/data/catalog";

/**
 * These cover the filtering contract the FastAPI service has to reproduce.
 * If a query shape changes here, the backend has to change with it.
 */

describe("projects", () => {
  it("returns everything by default", async () => {
    expect(await listProjects()).toHaveLength(completedProjects.length);
  });

  it("filters by type", async () => {
    const items = await listProjects({ type: "Institutional" });
    expect(items).toHaveLength(2);
    expect(items.every((p) => p.type === "Institutional")).toBe(true);
  });

  it("stacks filters", async () => {
    const items = await listProjects({ type: "Residential", city: "Gurugram" });
    expect(items.every((p) => p.type === "Residential" && p.city === "Gurugram")).toBe(true);
  });

  it("searches across name, city and service", async () => {
    const byCity = await listProjects({ q: "jaipur" });
    expect(byCity.length).toBeGreaterThan(0);
    expect(await listProjects({ q: "zzzznothing" })).toHaveLength(0);
  });

  it("sorts", async () => {
    const newest = await listProjects({ sort: "newest" });
    const oldest = await listProjects({ sort: "oldest" });
    expect(newest[0]!.year).toBeGreaterThanOrEqual(newest.at(-1)!.year);
    expect(oldest[0]!.year).toBeLessThanOrEqual(oldest.at(-1)!.year);

    const az = await listProjects({ sort: "az" });
    expect(az.map((p) => p.name)).toEqual([...az.map((p) => p.name)].sort());
  });

  it("does not mutate the source collection", async () => {
    const before = completedProjects.map((p) => p.id);
    await listProjects({ sort: "az" });
    expect(completedProjects.map((p) => p.id)).toEqual(before);
  });
});

describe("turn-key", () => {
  it("filters by status", async () => {
    const ready = await listTurnkey({ status: ["ready-to-sell"] });
    expect(ready).toHaveLength(2);
  });

  it("treats amenities as AND and configurations as OR", async () => {
    const all = await listTurnkey({ amenities: ["Swimming Pool", "Gymnasium"] });
    expect(all.every((p) => p.amenities.includes("Swimming Pool") && p.amenities.includes("Gymnasium"))).toBe(true);

    const any = await listTurnkey({ configuration: ["2 BHK", "5 BHK"] });
    expect(any.every((p) => p.configurations.some((c) => ["2 BHK", "5 BHK"].includes(c)))).toBe(true);
  });

  it("applies budget and area bounds", async () => {
    const cheap = await listTurnkey({ maxPrice: 1.5 });
    expect(cheap.every((p) => p.priceValue <= 1.5)).toBe(true);

    const big = await listTurnkey({ minArea: 2500 });
    expect(big.every((p) => p.areaMin >= 2500)).toBe(true);
  });

  it("resolves possession and stage buckets", async () => {
    const ready = await listTurnkey({ possession: ["ready"] });
    expect(ready.every((p) => p.possession === "Ready to move")).toBe(true);

    const early = await listTurnkey({ stage: ["early"] });
    expect(early.every((p) => p.progress < 25)).toBe(true);
  });

  it("puts available stock first by default", async () => {
    const items = await listTurnkey();
    expect(items[0]!.status).toBe("ready-to-sell");
    expect(items.at(-1)!.status).toBe("sold-out");
  });

  it("sorts by price", async () => {
    const asc = await listTurnkey({ sort: "price-asc" });
    const values = asc.map((p) => p.priceValue);
    expect(values).toEqual([...values].sort((a, b) => a - b));
  });
});

describe("floor plans", () => {
  it("filters by infrastructure and flooring", async () => {
    const villas = await listPlans({ infrastructure: ["Independent Villa"] });
    expect(villas).toHaveLength(1);

    const kota = await listPlans({ flooring: ["Kota Stone"] });
    expect(kota.every((p) => p.flooring.includes("Kota Stone"))).toBe(true);
    expect(kota.length).toBeLessThan(floorPlans.length);
  });

  it("applies the surface area band", async () => {
    const band = await listPlans({ minArea: 2000, maxArea: 4000 });
    expect(band.every((p) => p.builtUpArea >= 2000 && p.builtUpArea <= 4000)).toBe(true);
  });

  it("requires every requested format", async () => {
    const rvt = await listPlans({ formats: ["DWG", "RVT"] });
    expect(rvt.every((p) => p.formats.includes("DWG") && p.formats.includes("RVT"))).toBe(true);
  });

  it("can restrict to owned plans", async () => {
    const owned = await listPlans({ onlyOwned: true, ownedIds: ["fp-skyline-studio"] });
    expect(owned).toHaveLength(1);
    expect(owned[0]!.id).toBe("fp-skyline-studio");
  });

  it("sorts by area and price", async () => {
    const largest = await listPlans({ sort: "area-desc" });
    expect(largest[0]!.builtUpArea).toBe(24000);

    const cheapest = await listPlans({ sort: "price-asc" });
    expect(cheapest[0]!.price).toBeLessThanOrEqual(cheapest.at(-1)!.price);
  });
});

describe("careers", () => {
  it("filters by department", async () => {
    const eng = await listJobs({ department: "Engineering" });
    expect(eng).toHaveLength(1);
  });

  it("can return nothing", async () => {
    expect(await listJobs({ department: "Engineering", location: "Noida" })).toHaveLength(0);
  });
});

describe("search", () => {
  it("indexes every content type", async () => {
    const all = await search();
    const kinds = new Set(all.map((r) => r.kind));
    expect(kinds).toEqual(new Set(["project", "turnkey", "plan", "service", "blog"]));
  });

  it("ranks title matches above body matches", async () => {
    const results = await search({ q: "courtyard" });
    expect(results.length).toBeGreaterThan(0);
    expect(results[0]!.score).toBeGreaterThanOrEqual(results.at(-1)!.score);
  });

  it("narrows to a single kind", async () => {
    const blogs = await search({ q: "soil", kind: "blog" });
    expect(blogs.every((r) => r.kind === "blog")).toBe(true);
  });

  it("returns nothing for nonsense", async () => {
    expect(await search({ q: "qqqzzzxxx" })).toHaveLength(0);
  });

  it("produces routable hrefs", async () => {
    const all = await search();
    expect(all.every((r) => r.href.startsWith("/"))).toBe(true);
  });
});

describe("facets", () => {
  it("summarises every collection", async () => {
    const facets = await getFacets();

    expect(facets.projects.total).toBe(completedProjects.length);
    expect(facets.turnkey.total).toBe(turnkeyProjects.length);
    expect(facets.plans.total).toBe(floorPlans.length);

    expect(facets.turnkey.statusCounts["ready-to-sell"]).toBe(2);
    expect(facets.plans.categories).toContain("Residential");
    expect(facets.blog.featuredId).toBeTruthy();
  });

  it("counts match the filtered lists", async () => {
    const facets = await getFacets();
    for (const [type, count] of Object.entries(facets.plans.infrastructureCounts)) {
      const items = await listPlans({ infrastructure: [type] });
      expect(items).toHaveLength(count);
    }
  });
});

describe("purchase", () => {
  it("mints a licence for a real plan and tier", async () => {
    const licence = await purchaseLicence({
      planId: "fp-anantara-3bhk",
      tier: "commercial",
      name: "Asha Menon",
      email: "asha@example.com",
    });

    expect(licence.planId).toBe("fp-anantara-3bhk");
    expect(licence.tier).toBe("commercial");
    expect(licence.buyer).toBe("Asha Menon");
    expect(licence.licenceId).toMatch(/^IND-LIC-/);
  });

  it("rejects an unknown plan", async () => {
    await expect(
      purchaseLicence({ planId: "nope", tier: "personal", name: "x", email: "a@b.co" }),
    ).rejects.toThrow(/not found/i);
  });
});
