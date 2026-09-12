import { lazy, Suspense } from "react";
import { createBrowserRouter, type RouteObject } from "react-router-dom";
import { Layout } from "@/components/layout/Layout";
import { SectionLoader } from "@/components/ui/Feedback";
import RouteError from "@/pages/RouteError";
import HomePage from "@/pages/Home";

/**
 * Home is eager — it is the most likely entry point, so it should not wait on a
 * second network round-trip. Everything else is split.
 */
const CompletedProjects = lazy(() => import("@/pages/CompletedProjects"));
const ProjectDetail = lazy(() => import("@/pages/ProjectDetail"));
const TurnkeyProjects = lazy(() => import("@/pages/TurnkeyProjects"));
const TurnkeyDetail = lazy(() => import("@/pages/TurnkeyDetail"));
const FloorPlans = lazy(() => import("@/pages/FloorPlans"));
const FloorPlanDetail = lazy(() => import("@/pages/FloorPlanDetail"));
const Services = lazy(() => import("@/pages/Services"));
const ServiceDetail = lazy(() => import("@/pages/ServiceDetail"));
const About = lazy(() => import("@/pages/About"));
const Journal = lazy(() => import("@/pages/Journal"));
const ArticleDetail = lazy(() => import("@/pages/ArticleDetail"));
const Careers = lazy(() => import("@/pages/Careers"));
const JobDetail = lazy(() => import("@/pages/JobDetail"));
const Contact = lazy(() => import("@/pages/Contact"));
const Search = lazy(() => import("@/pages/Search"));
const NotFound = lazy(() => import("@/pages/NotFound"));

function page(element: React.ReactNode) {
  return <Suspense fallback={<SectionLoader />}>{element}</Suspense>;
}

const routes: RouteObject[] = [
  {
    path: "/",
    element: <Layout />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <HomePage /> },

      { path: "projects", element: page(<CompletedProjects />) },
      { path: "projects/:id", element: page(<ProjectDetail />) },

      { path: "turnkey", element: page(<TurnkeyProjects />) },
      { path: "turnkey/:id", element: page(<TurnkeyDetail />) },

      { path: "floor-plans", element: page(<FloorPlans />) },
      { path: "floor-plans/:id", element: page(<FloorPlanDetail />) },

      { path: "services", element: page(<Services />) },
      { path: "services/:id", element: page(<ServiceDetail />) },

      { path: "about", element: page(<About />) },

      { path: "journal", element: page(<Journal />) },
      { path: "journal/:id", element: page(<ArticleDetail />) },

      { path: "careers", element: page(<Careers />) },
      { path: "careers/:id", element: page(<JobDetail />) },

      { path: "contact", element: page(<Contact />) },
      { path: "search", element: page(<Search />) },

      { path: "*", element: page(<NotFound />) },
    ],
  },
];

export const router = createBrowserRouter(routes);
export { routes };
