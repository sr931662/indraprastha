import { Seo } from "@/components/layout/Seo";
import { PageTransition, Reveal, Stagger } from "@/motion";
import {
  CtaBand,
  PageHero,
  ProcessTrack,
  SafeImage,
  Section,
  SectionHead,
} from "@/components/ui/Blocks";
import { ButtonLink, LinkArrow } from "@/components/ui/Button";
import { ServiceCard } from "@/components/cards";
import { SectionLoader } from "@/components/ui/Feedback";
import { useServices } from "@/hooks";
import { imagePool, processSteps } from "@/data/site";

export default function Services() {
  const { data: services, isPending } = useServices();

  return (
    <PageTransition>
      <Seo
        title="Services — Architecture, Engineering & Construction"
        description="Architecture, civil engineering, structural planning, construction, turn-key development, project management, consultancy, renovation and interior design under one practice."
        path="/services"
      />

      <PageHero
        crumbs={[{ label: "Services" }]}
        eyebrow="What we do"
        title="Nine disciplines. One accountable practice."
        lead="Engage us for a single service or hand us the whole chain. Either way you work with the same people, and nobody hands your project over halfway through."
        media={
          <SafeImage
            src={imagePool.blueprint2}
            alt="Architect and engineer reviewing technical drawings together at a studio desk"
            loading="eager"
          />
        }
      >
        <div className="hero__actions mt-8" style={{ marginBottom: 0 }}>
          <ButtonLink to="/contact" variant="primary" icon="arrow-right">
            Discuss your requirement
          </ButtonLink>
          <ButtonLink to="/projects" variant="ghost">
            See the work
          </ButtonLink>
        </div>
      </PageHero>

      <Section>
        <SectionHead
          align="center"
          eyebrow="Our services"
          title="Choose a discipline, or the whole chain"
          lead="Each service below is offered independently. Most clients start with one and expand."
        />
        {isPending ? (
          <SectionLoader />
        ) : (
          <Stagger className="service-grid">
            {(services ?? []).map((service) => (
              <ServiceCard key={service.id} service={service} />
            ))}
          </Stagger>
        )}
      </Section>

      <Section tone="tint">
        <SectionHead
          eyebrow="How we work"
          title="The same six stages, whatever the scope"
          lead="A consultancy engagement may stop at stage two. A turn-key contract runs all six. The sequence does not change."
        />
        <ProcessTrack steps={processSteps} />
      </Section>

      <Section>
        <div className="split-cards">
          <Reveal className="split-card">
            <span className="split-card__num">01</span>
            <h3>Not sure which service you need?</h3>
            <p>
              Most enquiries arrive as a problem rather than a scope — a site that will not work, a
              budget that will not close, a building that has started to crack. Describe the problem
              and we will tell you which discipline solves it.
            </p>
            <LinkArrow to="/contact" className="mt-4">
              Describe your problem
            </LinkArrow>
          </Reveal>

          <Reveal className="split-card split-card--accent" delay={0.06}>
            <span className="split-card__num">02</span>
            <h3>Want one contract for everything?</h3>
            <p>
              Turn-key development wraps feasibility, design, approvals, construction and handover
              into a single agreement with one accountable party, a fixed scope and a fixed programme.
            </p>
            <LinkArrow to="/services/turnkey-development" className="mt-4">
              How turn-key works
            </LinkArrow>
          </Reveal>
        </div>
      </Section>

      <CtaBand
        eyebrow="Let us begin"
        title="Tell us what you are trying to build"
        body="Site, brief, budget, timeline. We will tell you which of these services you actually need — including the ones you do not."
        primary={{ label: "Discuss Your Project", to: "/contact" }}
        secondary={{ label: "+91 124 456 7890", to: "tel:+911244567890", external: true }}
      />
    </PageTransition>
  );
}
