import { Link } from "react-router-dom";
import { Seo } from "@/components/layout/Seo";
import { PageTransition } from "@/motion";

/** A record that is not there: renamed, withdrawn or never existed. */
export function Missing({ what, back }: { what: string; back: { to: string; label: string } }) {
  return (
    <PageTransition>
      <Seo title={`No such ${what}`} description={`That ${what} could not be found.`} noIndex />
      <section className="band missing">
        <h1>We could not find that {what}.</h1>
        <p className="prose">It may have been renamed or taken down.</p>
        <Link to={back.to} className="action">
          {back.label}
        </Link>
      </section>
    </PageTransition>
  );
}
