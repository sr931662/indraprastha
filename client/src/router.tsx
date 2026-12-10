import { lazy, Suspense } from "react";
import { createBrowserRouter, Navigate, type RouteObject, useParams } from "react-router-dom";
import { Layout } from "@/components/layout/Layout";
import { WhenPublished } from "@/components/site/WhenPublished";
import { SectionLoader } from "@/components/ui/Feedback";
import RouteError from "@/pages/RouteError";
import HomePage from "@/pages/Home";
import { AdminLayout } from "@/admin/AdminLayout";
import { AdminRoute } from "@/admin/AdminRoute";

/**
 * Home is eager — it is the most likely entry point, so it should not wait on a
 * second network round-trip. Everything else is split.
 */
const About = lazy(() => import("@/pages/About"));
const Expertise = lazy(() => import("@/pages/Expertise"));
const ServicePage = lazy(() => import("@/pages/ServicePage"));
const Work = lazy(() => import("@/pages/Work"));
const WorkDetail = lazy(() => import("@/pages/WorkDetail"));
const WhoWeServe = lazy(() => import("@/pages/WhoWeServe"));
const Segment = lazy(() => import("@/pages/WhoWeServe").then((m) => ({ default: m.Segment })));
const Developments = lazy(() => import("@/pages/Developments"));
const DevelopmentDetail = lazy(() => import("@/pages/DevelopmentDetail"));
const Capability = lazy(() => import("@/pages/Capability"));
const Privacy = lazy(() => import("@/pages/Legal").then((m) => ({ default: m.Privacy })));
const Terms = lazy(() => import("@/pages/Legal").then((m) => ({ default: m.Terms })));
const FloorPlans = lazy(() => import("@/pages/FloorPlans"));
const FloorPlanDetail = lazy(() => import("@/pages/FloorPlanDetail"));
const Journal = lazy(() => import("@/pages/Journal"));
const ArticleDetail = lazy(() => import("@/pages/ArticleDetail"));
const Careers = lazy(() => import("@/pages/Careers"));
const JobDetail = lazy(() => import("@/pages/JobDetail"));
const Contact = lazy(() => import("@/pages/Contact"));
const Search = lazy(() => import("@/pages/Search"));
const NotFound = lazy(() => import("@/pages/NotFound"));

/* The content console. Lazy as a block — a visitor reading the journal should
   never download the CMS, and none of it renders without a token anyway. */
const AdminLogin = lazy(() => import("@/admin/pages/Login"));
const AdminDashboard = lazy(() => import("@/admin/pages/Dashboard"));
const Enquiries = lazy(() => import("@/admin/pages/Enquiries"));
const ContentList = lazy(() => import("@/admin/pages/ContentList"));
const ContentEditor = lazy(() => import("@/admin/pages/ContentEditor"));
const MediaLibrary = lazy(() => import("@/admin/pages/MediaLibrary"));
const AdminSettings = lazy(() => import("@/admin/pages/Settings"));

function page(element: React.ReactNode) {
  return <Suspense fallback={<SectionLoader />}>{element}</Suspense>;
}

function published(kind: "blog" | "jobs" | "plans", name: string, element: React.ReactNode) {
  return (
    <WhenPublished kind={kind} name={name}>
      {page(element)}
    </WhenPublished>
  );
}

/** Services that were renamed or folded into another. */
const RENAMED: Record<string, string> = {
  "structural-planning": "structural-engineering",
  "turnkey-development": "real-estate-development",
  consultancy: "",
  renovation: "",
};

function Moved({ to }: { to: string }) {
  const { id } = useParams();
  const slug = id ? (RENAMED[id] ?? id) : "";
  return <Navigate to={slug ? `${to}/${slug}` : to} replace />;
}

const routes: RouteObject[] = [
  {
    path: "/",
    element: <Layout />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <HomePage /> },

      { path: "about", element: page(<About />) },
      { path: "corporate-capability", element: page(<Capability />) },

      { path: "expertise", element: page(<Expertise />) },
      { path: "expertise/:id", element: page(<ServicePage />) },

      { path: "work", element: page(<Work />) },
      { path: "work/:id", element: page(<WorkDetail />) },

      { path: "who-we-serve", element: page(<WhoWeServe />) },
      { path: "who-we-serve/:id", element: page(<Segment />) },

      { path: "developments", element: page(<Developments />) },
      { path: "developments/:id", element: page(<DevelopmentDetail />) },

      // Addresses the first version of the site used.
      { path: "services", element: <Moved to="/expertise" /> },
      { path: "services/:id", element: <Moved to="/expertise" /> },
      { path: "projects", element: <Moved to="/work" /> },
      { path: "projects/:id", element: <Moved to="/work" /> },
      { path: "turnkey", element: <Moved to="/developments" /> },
      { path: "turnkey/:id", element: <Moved to="/developments" /> },
      { path: "approach", element: <Navigate to="/#approach" replace /> },
      { path: "insights", element: <Navigate to="/journal" replace /> },

      { path: "floor-plans", element: published("plans", "Floor plans", <FloorPlans />) },
      { path: "floor-plans/:id", element: published("plans", "Floor plans", <FloorPlanDetail />) },

      { path: "journal", element: published("blog", "Insights", <Journal />) },
      { path: "journal/:id", element: published("blog", "Insights", <ArticleDetail />) },

      { path: "careers", element: published("jobs", "Careers", <Careers />) },
      { path: "careers/:id", element: published("jobs", "Careers", <JobDetail />) },

      { path: "contact", element: page(<Contact />) },
      { path: "search", element: page(<Search />) },
      { path: "privacy", element: page(<Privacy />) },
      { path: "terms", element: page(<Terms />) },

      { path: "*", element: page(<NotFound />) },
    ],
  },

  /* The console sits outside the public Layout: it has its own shell, and the
     site header and footer would be noise around a data table. Login is outside
     the guard for the obvious reason. */
  { path: "/admin/login", element: page(<AdminLogin />), errorElement: <RouteError /> },
  {
    path: "/admin",
    element: (
      <AdminRoute>
        <AdminLayout />
      </AdminRoute>
    ),
    errorElement: <RouteError />,
    children: [
      { index: true, element: page(<AdminDashboard />) },
      { path: "content/:entityType", element: page(<ContentList />) },
      { path: "content/:entityType/:id", element: page(<ContentEditor />) },
      { path: "enquiries", element: page(<Enquiries />) },
      { path: "media", element: page(<MediaLibrary />) },
      { path: "settings", element: page(<AdminSettings />) },
    ],
  },
];

export const router = createBrowserRouter(routes);
export { routes };
