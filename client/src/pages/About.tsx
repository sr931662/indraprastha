import { Seo } from "@/components/layout/Seo";
import { PageTransition, Reveal, Stagger } from "@/motion";
import { CtaBand, PageHero, SafeImage, Section, SectionHead } from "@/components/ui/Blocks";
import { ButtonLink } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Eyebrow } from "@/components/ui/Chips";
import { imagePool, stats, team, timeline, values } from "@/data/site";

export default function About() {
  return (
    <PageTransition>
      <Seo
        title="About"
        description="A design and engineering practice founded in 2011. Our vision, philosophy, leadership, timeline and the people who design, engineer and build our projects."
        path="/about"
      />

      <PageHero
        crumbs={[{ label: "About" }]}
        eyebrow="Since 2011"
        title="We started as engineers. That still shows in the architecture."
        lead="Indraprastha began in a Gurugram flat as a two-person structural consultancy, reviewing other firms' drawings. Fifteen years later we design, engineer and build our own — and we still read every set the way a reviewer would."
        stats={stats}
      />

      {/* -------------------------------------------------- vision/mission */}
      <Section>
        <div className="philosophy-grid">
          <Reveal preset="left" className="philosophy-card">
            <span className="philosophy-card__icon">
              <Icon name="eye" />
            </span>
            <h2 style={{ fontSize: "1.5rem" }}>Vision</h2>
            <p className="lead" style={{ fontSize: "1.02rem" }}>
              That a building&apos;s quality should be verifiable, not asserted. We want a client to be
              able to check every claim we make — the temperature in the classroom, the vibration at
              the machine bay, the variation across the contract.
            </p>
          </Reveal>

          <Reveal preset="right" className="philosophy-card">
            <span className="philosophy-card__icon">
              <Icon name="target" />
            </span>
            <h2 style={{ fontSize: "1.5rem" }}>Mission</h2>
            <p className="lead" style={{ fontSize: "1.02rem" }}>
              To close the gap between drawing and site by keeping design, engineering and
              construction inside one practice — so that the person who specified the detail is the
              person who has to build it.
            </p>
          </Reveal>
        </div>
      </Section>

      {/* ------------------------------------------------------- founder -- */}
      <Section tone="tint">
        <div className="founder">
          <Reveal preset="left" className="founder__media">
            <SafeImage
              src={imagePool.portrait1}
              alt="Ar. Rohan Mehta, Principal Architect and founder of Indraprastha"
            />
          </Reveal>

          <Reveal preset="right">
            <Eyebrow>Principal</Eyebrow>
            <h2>“The drawing is a promise. Somebody has to keep it.”</h2>
            <p className="lead">
              Rohan Mehta founded the practice in 2011 after eight years in structural consultancy,
              where he spent most of his time reviewing drawings that could not be built as issued.
              The habit of reading a set for what will actually happen on site — rather than what it
              depicts — is the practice&apos;s founding discipline.
            </p>
            <p>
              He leads design across the residential and institutional portfolio, and still attends
              reinforcement inspections on projects he has drawn. He is a registered architect with
              the Council of Architecture and holds a postgraduate degree in structural engineering —
              an unusual pairing that explains a good deal about how the practice is organised.
            </p>
            <p className="founder__sign">Rohan Mehta</p>
            <p className="small">
              Principal Architect &amp; Founder · B.Arch., M.Tech (Structures), COA registered
            </p>
          </Reveal>
        </div>
      </Section>

      {/* ---------------------------------------------------- philosophy -- */}
      <Section>
        <SectionHead
          align="center"
          eyebrow="Two disciplines, one conversation"
          title="Our philosophy, stated plainly"
        />
        <div className="philosophy-grid">
          <Reveal className="philosophy-card">
            <span className="philosophy-card__icon">
              <Icon name="compass" />
            </span>
            <h3>Architecture</h3>
            <p>
              We design in section as much as in plan. A courtyard drawn on a plan is a gesture; a
              courtyard sized against the sun path in section is a cooling strategy. Most of what
              makes a building comfortable — ceiling volume, shadow depth, the escape path for warm
              air — is invisible on a floor plate.
            </p>
            <p>
              We also work with restraint by default. Three materials detailed properly beat thirty,
              because every extra material is another junction, another vendor and another place for
              the design to quietly fall apart under value engineering.
            </p>
          </Reveal>

          <Reveal className="philosophy-card" delay={0.06}>
            <span className="philosophy-card__icon">
              <Icon name="helmet" />
            </span>
            <h3>Engineering</h3>
            <p>
              Engineering is not a service applied after the design is finished. Our structural
              engineers sit in concept reviews because roughly 60% of a building&apos;s structural cost
              is committed in the first three weeks — while the column grid is still free to move.
            </p>
            <p>
              We design to the soil report in front of us, not to a conservative assumption. We take
              our own measurements before sizing an isolation detail. And we build full-scale mock-ups
              of anything we have not built before, because a facade that fails in a trial panel is
              cheap.
            </p>
          </Reveal>
        </div>
      </Section>

      {/* ------------------------------------------------------ timeline -- */}
      <Section tone="surface">
        <SectionHead
          eyebrow="How we got here"
          title="Fifteen years, one deliberate direction"
          lead="Each step below was a response to a problem we kept hitting, not a growth plan."
        />
        <Stagger className="timeline" stagger={0.08}>
          {timeline.map((entry) => (
            <Reveal key={entry.year} className="timeline__item">
              <div className="timeline__year">{entry.year}</div>
              <div>
                <h3>{entry.title}</h3>
                <p>{entry.desc}</p>
              </div>
            </Reveal>
          ))}
        </Stagger>
      </Section>

      {/* -------------------------------------------------------- values -- */}
      <Section tone="tint">
        <SectionHead
          eyebrow="What we hold to"
          title="Four commitments we are willing to be judged on"
        />
        <Stagger className="grid grid-2 grid-gap-lg">
          {values.map((value, index) => (
            <Reveal key={value.title} className="value-card">
              <div className="value-card__num">{String(index + 1).padStart(2, "0")}</div>
              <h3>{value.title}</h3>
              <p>{value.desc}</p>
            </Reveal>
          ))}
        </Stagger>
      </Section>

      {/* ---------------------------------------------------------- team -- */}
      <Section>
        <SectionHead
          eyebrow="The people"
          title="Leadership"
          lead="A hundred and ten people across three studios. These eight set the standard the rest of us work to."
          action={
            <ButtonLink to="/careers" variant="ghost" icon="arrow-right">
              Join the team
            </ButtonLink>
          }
        />
        <Stagger className="team-grid" stagger={0.05}>
          {team.map((member) => (
            <Reveal key={member.name} className="team-card">
              <div className="team-card__media">
                <SafeImage src={member.img} alt={`${member.name} — ${member.role}`} />
              </div>
              <div>
                <h3>{member.name}</h3>
                <span className="role">{member.role}</span>
              </div>
            </Reveal>
          ))}
        </Stagger>
      </Section>

      <CtaBand
        eyebrow="Work with us"
        title="Let us build something that lasts"
        body="Whether you are commissioning a building or buying one we have built, the first conversation is the same — what are you trying to achieve, and does it add up?"
        primary={{ label: "Discuss Your Project", to: "/contact" }}
        secondary={{ label: "See our work", to: "/projects" }}
      />
    </PageTransition>
  );
}
