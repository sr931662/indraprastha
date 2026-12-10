import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Seo } from "@/components/layout/Seo";
import { SectionLoader } from "@/components/ui/Feedback";
import { useFacets } from "@/hooks";
import { PageTransition } from "@/motion";

/**
 * Guards a section that only makes sense with something in it. An empty
 * careers page full of benefits, or a shop with no drawings, says the wrong
 * thing; the footer hides the links on the same condition.
 */
export function WhenPublished({
  kind,
  name,
  children,
}: {
  kind: "blog" | "jobs" | "plans";
  name: string;
  children: ReactNode;
}) {
  const { data, isPending } = useFacets();
  if (isPending) return <SectionLoader />;
  if (data && data[kind].total === 0) {
    return (
      <PageTransition>
        <Seo title={name} description={`${name} at Indraprastha Engineers & Architects.`} noIndex />
        <section className="band missing">
          <h1>{name}</h1>
          <p className="prose">Nothing is published here at the moment.</p>
          <Link to="/contact" className="action">
            Contact us
          </Link>
        </section>
      </PageTransition>
    );
  }
  return children;
}
