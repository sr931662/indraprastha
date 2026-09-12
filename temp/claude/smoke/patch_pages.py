import io, os

BASE = "D:/Shivam folder/Mavicode/Projects/Indraprastha/client/"

def rw(path, pairs):
    full = BASE + path
    s = io.open(full, encoding="utf-8").read()
    for a, b in pairs:
        assert a in s, (path, a[:80])
        s = s.replace(a, b)
    io.open(full, "w", encoding="utf-8").write(s)
    print("patched", os.path.basename(path))


rw("src/pages/Careers.tsx", [
    ('import { useDebounced, useJobs, useUrlFilters } from "@/hooks";\nimport { imagePool, jobs as allJobs } from "@/data/content";',
     'import { useDebounced, useFacets, useJobs, useUrlFilters } from "@/hooks";\nimport { imagePool } from "@/data/site";'),
    ("""  const facets = useMemo(
    () => ({
      department: [...new Set(allJobs.map((j) => j.department))].sort(),
      location: [...new Set(allJobs.map((j) => j.location))].sort(),
      type: [...new Set(allJobs.map((j) => j.type))].sort(),
    }),
    [],
  );""",
     """  const { data: allFacets } = useFacets();
  const facets = allFacets?.jobs;"""),
    ("...facets.department.map((d) => ({ value: d, label: d })),",
     "...(facets?.departments ?? []).map((d) => ({ value: d, label: d })),"),
    ("...facets.location.map((l) => ({ value: l, label: l })),",
     "...(facets?.locations ?? []).map((l) => ({ value: l, label: l })),"),
    ("...facets.type.map((t) => ({ value: t, label: t })),",
     "...(facets?.types ?? []).map((t) => ({ value: t, label: t })),"),
    ("            const count = allJobs.filter((j) => j.department === department).length;",
     "            const count = facets?.departmentCounts[department] ?? 0;"),
])

rw("src/pages/FloorPlans.tsx", [
    ('import { useDebounced, usePlans, useUrlFilters } from "@/hooks";\nimport { useLicenceStore } from "@/store/licences";\nimport { floorPlans, flooringTypes } from "@/data/content";',
     'import { useDebounced, useFacets, usePlans, useUrlFilters } from "@/hooks";\nimport { useLicenceStore } from "@/store/licences";'),
    ("""  const facets = useMemo(
    () => ({
      category: uniq(floorPlans.map((p) => p.category)),
      infrastructure: uniq(floorPlans.map((p) => p.infrastructure)),
      style: uniq(floorPlans.map((p) => p.style)),
      bedrooms: uniq(floorPlans.map((p) => p.bedrooms).filter((b) => b > 0)).map(String),
      floors: uniq(floorPlans.map((p) => p.floors)).map(String),
      formats: ["DWG", "DXF", "PDF", "RVT"],
    }),
    [],
  );

  const count = (predicate: (p: (typeof floorPlans)[number]) => boolean) =>
    floorPlans.filter(predicate).length;""",
     """  const { data: allFacets } = useFacets();
  const facets = allFacets?.plans;"""),
    ("            count={count((p) => p.category === category)}",
     "            count={facets?.categoryCounts[category] ?? 0}"),
    ("            count={floorPlans.length}", "            count={facets?.total ?? 0}"),
    ("          {facets.category.map((category) => (", "          {(facets?.categories ?? []).map((category) => ("),
    ("of {floorPlans.length} licensed plan sets", "of {facets?.total ?? plans.length} licensed plan sets"),
    ("""  const stats = useMemo(
    () => [
      { value: floorPlans.length, suffix: "", label: "Plan sets available" },
      {
        value: floorPlans.reduce((sum, p) => sum + p.sales, 0),
        suffix: "+",
        label: "Licences issued",
      },
      { value: 4, suffix: "", label: "File formats included" },
      { value: 12, suffix: "", label: "Months of free revisions" },
    ],
    [],
  );""",
     """  const stats = useMemo(
    () => [
      { value: facets?.total ?? 0, suffix: "", label: "Plan sets available" },
      { value: facets?.totalSales ?? 0, suffix: "+", label: "Licences issued" },
      { value: 4, suffix: "", label: "File formats included" },
      { value: 12, suffix: "", label: "Months of free revisions" },
    ],
    [facets],
  );"""),
    ("""          {facets.infrastructure.map((type) => (
            <CheckRow
              key={type}
              checked={filters.infrastructure.includes(type)}
              onChange={() => toggle("infrastructure", type)}
              count={count((p) => p.infrastructure === type)}
            >""",
     """          {(facets?.infrastructure ?? []).map((type) => (
            <CheckRow
              key={type}
              checked={filters.infrastructure.includes(type)}
              onChange={() => toggle("infrastructure", type)}
              count={facets?.infrastructureCounts[type] ?? 0}
            >"""),
    ("""          {flooringTypes
            .filter((f) => count((p) => p.flooring.includes(f)) > 0)
            .map((flooring) => (
              <CheckRow
                key={flooring}
                checked={filters.flooring.includes(flooring)}
                onChange={() => toggle("flooring", flooring)}
                count={count((p) => p.flooring.includes(flooring))}
              >
                {flooring}
              </CheckRow>
            ))}""",
     """          {(facets?.flooring ?? []).map((flooring) => (
            <CheckRow
              key={flooring}
              checked={filters.flooring.includes(flooring)}
              onChange={() => toggle("flooring", flooring)}
              count={facets?.flooringCounts[flooring] ?? 0}
            >
              {flooring}
            </CheckRow>
          ))}"""),
    ("""          {facets.bedrooms.map((bedrooms) => (
            <CheckRow
              key={bedrooms}
              checked={filters.bedrooms.includes(bedrooms)}
              onChange={() => toggle("bedrooms", bedrooms)}
              count={count((p) => String(p.bedrooms) === bedrooms)}
            >""",
     """          {(facets?.bedrooms ?? []).map((bedrooms) => (
            <CheckRow
              key={bedrooms}
              checked={filters.bedrooms.includes(bedrooms)}
              onChange={() => toggle("bedrooms", bedrooms)}
              count={facets?.bedroomCounts[bedrooms] ?? 0}
            >"""),
    ("""          {facets.floors.map((floors) => (
            <CheckRow
              key={floors}
              checked={filters.floors.includes(floors)}
              onChange={() => toggle("floors", floors)}
              count={count((p) => String(p.floors) === floors)}
            >""",
     """          {(facets?.floors ?? []).map((floors) => (
            <CheckRow
              key={floors}
              checked={filters.floors.includes(floors)}
              onChange={() => toggle("floors", floors)}
              count={facets?.floorCounts[floors] ?? 0}
            >"""),
    ("""          {facets.style.map((style) => (
            <CheckRow
              key={style}
              checked={filters.style.includes(style)}
              onChange={() => toggle("style", style)}
              count={count((p) => p.style === style)}
            >""",
     """          {(facets?.styles ?? []).map((style) => (
            <CheckRow
              key={style}
              checked={filters.style.includes(style)}
              onChange={() => toggle("style", style)}
              count={facets?.styleCounts[style] ?? 0}
            >"""),
    ("""          {facets.formats.map((format) => (
            <CheckRow
              key={format}
              checked={filters.formats.includes(format)}
              onChange={() => toggle("formats", format)}
              count={count((p) => p.formats.includes(format))}
            >""",
     """          {(facets?.formats ?? []).map((format) => (
            <CheckRow
              key={format}
              checked={filters.formats.includes(format)}
              onChange={() => toggle("formats", format)}
              count={facets?.formatCounts[format] ?? 0}
            >"""),
    ("""function uniq<T>(values: T[]): T[] {
  return [...new Set(values)].sort();
}

""", ""),
])

rw("src/pages/TurnkeyProjects.tsx", [
    ('import { useDebounced, useTurnkeyProjects, useUrlFilters } from "@/hooks";\nimport { turnkeyProjects } from "@/data/content";',
     'import { useDebounced, useFacets, useTurnkeyProjects, useUrlFilters } from "@/hooks";'),
    ("""  const facets = useMemo(
    () => ({
      propertyType: uniq(turnkeyProjects.map((p) => p.propertyType)),
      city: uniq(turnkeyProjects.map((p) => p.city)),
      configuration: uniq(turnkeyProjects.flatMap((p) => p.configurations)),
      amenities: uniq(turnkeyProjects.flatMap((p) => p.amenities)),
    }),
    [],
  );

  const countBy = (key: "propertyType" | "city", value: string) =>
    turnkeyProjects.filter((p) => p[key] === value).length;""",
     """  const { data: allFacets } = useFacets();
  const facets = allFacets?.turnkey;"""),
    ("""  const stats = useMemo(
    () => [
      { value: turnkeyProjects.length, suffix: "", label: "Live developments" },
      {
        value: turnkeyProjects.filter((p) => p.status === "ready-to-sell").length,
        suffix: "",
        label: "Ready to move in",
      },
      {
        value: turnkeyProjects.reduce((sum, p) => sum + p.units, 0),
        suffix: "",
        label: "Homes & units delivered or planned",
      },
      { value: uniq(turnkeyProjects.map((p) => p.city)).length, suffix: "", label: "Cities" },
    ],
    [],
  );""",
     """  const stats = useMemo(
    () => [
      { value: facets?.total ?? 0, suffix: "", label: "Live developments" },
      { value: facets?.readyCount ?? 0, suffix: "", label: "Ready to move in" },
      { value: facets?.totalUnits ?? 0, suffix: "", label: "Homes & units delivered or planned" },
      { value: facets?.cities.length ?? 0, suffix: "", label: "Cities" },
    ],
    [facets],
  );"""),
    ("              count={turnkeyProjects.length}", "              count={facets?.total ?? 0}"),
    ("""                count={turnkeyProjects.filter((p) => p.status === status).length}
                onClick={() => toggle("status", status)}
              >""",
     """                count={facets?.statusCounts[status] ?? 0}
                onClick={() => toggle("status", status)}
              >"""),
    ("""              count={turnkeyProjects.filter((p) => p.status === status).length}
            >""",
     """              count={facets?.statusCounts[status] ?? 0}
            >"""),
    ("of {turnkeyProjects.length} turn-key", "of {facets?.total ?? results.length} turn-key"),
    ("""          {facets.propertyType.map((type) => (
            <CheckRow
              key={type}
              checked={filters.propertyType.includes(type)}
              onChange={() => toggle("propertyType", type)}
              count={countBy("propertyType", type)}
            >""",
     """          {(facets?.propertyTypes ?? []).map((type) => (
            <CheckRow
              key={type}
              checked={filters.propertyType.includes(type)}
              onChange={() => toggle("propertyType", type)}
              count={facets?.propertyTypeCounts[type] ?? 0}
            >"""),
    ("""          {facets.city.map((city) => (
            <CheckRow
              key={city}
              checked={filters.city.includes(city)}
              onChange={() => toggle("city", city)}
              count={countBy("city", city)}
            >""",
     """          {(facets?.cities ?? []).map((city) => (
            <CheckRow
              key={city}
              checked={filters.city.includes(city)}
              onChange={() => toggle("city", city)}
              count={facets?.cityCounts[city] ?? 0}
            >"""),
    ("{facets.configuration.map((config) => (", "{(facets?.configurations ?? []).map((config) => ("),
    ("{facets.amenities.map((amenity) => (", "{(facets?.amenities ?? []).map((amenity) => ("),
    ("""function uniq<T>(values: T[]): T[] {
  return [...new Set(values)].sort();
}

""", ""),
])

rw("src/pages/Journal.tsx", [
    ('import { useBlogPosts, useDebounced, useUrlFilters } from "@/hooks";\nimport { blogPosts } from "@/data/content";',
     'import { useBlogPosts, useDebounced, useFacets, useUrlFilters } from "@/hooks";'),
    ("""  const featured = useMemo(() => blogPosts.find((p) => p.featured) ?? blogPosts[0]!, []);
  const categories = useMemo(() => [...new Set(blogPosts.map((p) => p.category))].sort(), []);""",
     """  const { data: allFacets } = useFacets();
  const facets = allFacets?.blog;

  /* The API nominates the featured article; we read it from the loaded list. */
  const { data: allPosts } = useBlogPosts();
  const featured = useMemo(
    () => (allPosts ?? []).find((p) => p.id === facets?.featuredId) ?? (allPosts ?? [])[0],
    [allPosts, facets],
  );"""),
    ("of {blogPosts.length} articles", "of {facets?.total ?? posts.length} articles"),
    ("            count={blogPosts.length}", "            count={facets?.total ?? 0}"),
    ("          {categories.map((category) => (", "          {(facets?.categories ?? []).map((category) => ("),
    ("              count={blogPosts.filter((p) => p.category === category).length}",
     "              count={facets?.categoryCounts[category] ?? 0}"),
])

print("done")
