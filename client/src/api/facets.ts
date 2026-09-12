/**
 * Facet + aggregate shapes.
 *
 * Listing pages need option lists, counts and headline totals. Deriving those
 * on the client would mean shipping the whole catalogue to every visitor, so
 * they come from the API instead. FastAPI should expose this as
 * `GET /meta/facets` and can compute it with a handful of GROUP BY queries.
 */

export interface ProjectFacets {
  types: string[];
  cities: string[];
  years: string[];
  services: string[];
  total: number;
  totalAreaK: number;
}

export interface TurnkeyFacets {
  propertyTypes: string[];
  cities: string[];
  configurations: string[];
  amenities: string[];
  statusCounts: Record<string, number>;
  propertyTypeCounts: Record<string, number>;
  cityCounts: Record<string, number>;
  total: number;
  readyCount: number;
  totalUnits: number;
}

export interface PlanFacets {
  categories: string[];
  infrastructure: string[];
  styles: string[];
  bedrooms: string[];
  floors: string[];
  formats: string[];
  flooring: string[];
  categoryCounts: Record<string, number>;
  infrastructureCounts: Record<string, number>;
  styleCounts: Record<string, number>;
  bedroomCounts: Record<string, number>;
  floorCounts: Record<string, number>;
  formatCounts: Record<string, number>;
  flooringCounts: Record<string, number>;
  total: number;
  totalSales: number;
}

export interface BlogFacets {
  categories: string[];
  categoryCounts: Record<string, number>;
  total: number;
  featuredId: string;
}

export interface JobFacets {
  departments: string[];
  locations: string[];
  types: string[];
  departmentCounts: Record<string, number>;
  total: number;
}

export interface SiteFacets {
  projects: ProjectFacets;
  turnkey: TurnkeyFacets;
  plans: PlanFacets;
  blog: BlogFacets;
  jobs: JobFacets;
}
