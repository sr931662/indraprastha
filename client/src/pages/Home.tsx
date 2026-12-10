import { Link } from "react-router-dom";
import { Approach } from "@/components/home/Approach";
import { Pillars } from "@/components/home/Pillars";
import { Journeys, Quality, Sectors, Testimonials, Work } from "@/components/home/Sections";
import { Story } from "@/components/home/Story";
import { useHashScroll } from "@/components/home/useHashScroll";
import { Seo } from "@/components/layout/Seo";
import { Enquire } from "@/components/site/Enquire";
import { Leadership } from "@/components/site/People";
import { Timeline } from "@/components/site/Timeline";
import { organisationLd, websiteLd } from "@/lib/structured-data";
import { seo } from "@/lib/seo";
import { PageTransition } from "@/motion";

/**
 * The corporate introduction.
 *
 * Three live stages (who we are, what we do, how we work) with quiet editorial
 * sections between them. See components/maquette for the models and
 * data/company.ts for the facts.
 */
export default function Home() {
  useHashScroll();

  return (
    <PageTransition>
      <Seo {...seo("/")} jsonLd={[organisationLd(), websiteLd()]} />
      <Story />
      <Journeys />
      <Pillars />
      <Work />
      <Sectors />
      <Approach />
      <Quality />
      <Timeline />
      <Leadership>
        <Link to="/about" className="action">
          About the organisation
        </Link>
      </Leadership>
      <Testimonials />
      <Enquire
        scene
        title="Let's bring your next project to life."
        body="Tell us the site, the brief and the budget, or the property you are looking for. We will tell you honestly what is possible."
      />
    </PageTransition>
  );
}
