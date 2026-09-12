import { useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { motion } from "framer-motion";
import { Seo } from "@/components/layout/Seo";
import { PageTransition, Reveal, Stagger } from "@/motion";
import { Breadcrumbs, Figure, SafeImage, Section, SectionHead } from "@/components/ui/Blocks";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Eyebrow, StatusBadge, Tag } from "@/components/ui/Chips";
import { Accordion } from "@/components/ui/Disclosure";
import { EmptyState, SectionLoader } from "@/components/ui/Feedback";
import { Lightbox, type LightboxImage } from "@/components/ui/Overlay";
import { PropertyCard } from "@/components/cards";
import { amenityIcon } from "@/components/cards/amenities";
import { EnquiryModal } from "@/components/sections/EnquiryModal";
import { FloorPlanDrawing } from "@/components/floorplan/FloorPlan";
import { useTurnkeyProject, useTurnkeyProjects } from "@/hooks";
import { CTA_BY_STATUS } from "@/lib/constants";
import { usePlans } from "@/hooks";
import type { TurnkeyProject } from "@/types";

export default function TurnkeyDetail() {
  const { id } = useParams<{ id: string }>();
  const { data: project, isPending, isError } = useTurnkeyProject(id);
  const { data: all } = useTurnkeyProjects({ sort: "status" });
  const [lightbox, setLightbox] = useState<number | null>(null);
  const [planIndex, setPlanIndex] = useState(0);
  const [enquiry, setEnquiry] = useState<TurnkeyProject | null>(null);

  const similar = useMemo(
    () => (all ?? []).filter((p) => p.id !== project?.id && p.status !== "sold-out").slice(0, 3),
    [all, project],
  );

  /**
   * Indicative layouts are drawn from marketplace plans whose bedroom count
   * matches the configuration — the same renderer, in preview mode.
   */
  const { data: plans } = usePlans({ sort: "popular" });

  const samplePlan = useMemo(() => {
    if (!project || !plans?.length) return null;
    const beds = Number.parseInt(project.configTable[planIndex]?.config ?? "", 10);
    return (
      plans.find((p) => p.bedrooms === beds && p.category === "Residential") ??
      plans.find((p) => p.bedrooms === beds) ??
      plans[0]!
    );
  }, [project, planIndex, plans]);

  if (isPending) return <SectionLoader label="Loading development" />;

  if (isError || !project) {
    return (
      <PageTransition>
        <Seo title="Development not found" description="That development could not be found." noIndex />
        <Section>
          <h1 className="sr-only">Not found</h1>
          <EmptyState
            level={2}
            title="Development not found"
            message="We could not find that project. It may have completed and been archived."
          />
          <div className="text-center mt-8">
            <ButtonLink to="/turnkey" variant="primary" icon="arrow-right">
              Back to turn-key projects
            </ButtonLink>
          </div>
        </Section>
      </PageTransition>
    );
  }

  const cta = CTA_BY_STATUS[project.status];
  const soldOut = project.status === "sold-out";
  const gallery: LightboxImage[] = project.gallery.map((src, i) => ({
    src,
    alt: `${project.name} — image ${i + 1}`,
  }));

  return (
    <PageTransition>
      <Seo
        title={`${project.name} — ${project.location}`}
        description={project.excerpt}
        path={`/turnkey/${project.id}`}
        image={project.cover}
        type="article"
      />

      {/* --------------------------------------------------- hero gallery */}
      <section className="detail-hero" style={{ paddingBottom: 0 }}>
        <div className="container container--wide">
          <Breadcrumbs items={[{ label: "Turn-Key Projects", to: "/turnkey" }, { label: project.name }]} />

          <div className="tk-hero">
            <motion.button
              type="button"
              className="tk-hero__main"
              onClick={() => setLightbox(0)}
              aria-label="Enlarge main image"
              initial={{ opacity: 0, scale: 1.02 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.6 }}
            >
              <SafeImage src={project.gallery[0]!} alt={`${project.name} — main view`} loading="eager" />
            </motion.button>

            <div className="tk-hero__side">
              <button type="button" className="tk-hero__thumb" onClick={() => setLightbox(1)} aria-label="Enlarge image 2">
                <SafeImage src={project.gallery[1]!} alt={`${project.name} — view 2`} />
              </button>
              <button type="button" className="tk-hero__thumb" onClick={() => setLightbox(2)} aria-label="View all images">
                <SafeImage src={project.gallery[2]!} alt={`${project.name} — view 3`} />
                <span className="tk-hero__more">+{project.gallery.length - 3} more</span>
              </button>
            </div>
          </div>

          <Reveal className="tk-summary">
            <div>
              <div className="detail-hero__tags mb-4">
                <StatusBadge status={project.status} />
                <Tag plain>{project.propertyType}</Tag>
                <Tag plain>{project.stage}</Tag>
              </div>
              <h1 style={{ marginBottom: 8, fontSize: "clamp(1.9rem,3.4vw,2.8rem)" }}>{project.name}</h1>
              <p className="property-card__loc" style={{ fontSize: ".95rem" }}>
                <Icon name="map-pin" />
                {project.location}
              </p>
            </div>

            <div className="tk-summary__price">
              {soldOut ? (
                <>
                  <div className="amount" style={{ color: "var(--text-muted)" }}>
                    Fully sold
                  </div>
                  <div className="note">Completed and handed over</div>
                </>
              ) : (
                <>
                  <div className="note">Starting from</div>
                  <div className="amount">{project.priceLabel}</div>
                  <div className="note">
                    {project.areaRange} · {project.possession}
                  </div>
                </>
              )}
              <div className="tk-summary__actions">
                <Button variant="primary" icon="arrow-right" onClick={() => setEnquiry(project)}>
                  {cta.label}
                </Button>
                {soldOut ? (
                  <ButtonLink to="/turnkey" variant="ghost">
                    Browse all projects
                  </ButtonLink>
                ) : (
                  <ButtonLink to="#enquiry" variant="ghost" external>
                    Send an enquiry
                  </ButtonLink>
                )}
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ------------------------------------------------ overview + aside */}
      <Section id="overview">
        <div className="detail-layout">
          <div className="detail-body">
            <h2>Overview</h2>
            <p>{project.overview}</p>

            <h2 id="architecture">Architecture</h2>
            <p>{project.architecture}</p>

            <Figure
              src={project.gallery[3] ?? project.gallery[0]!}
              alt={`${project.name} — architectural view`}
              caption={`${project.name} — ${project.location}`}
            />

            <h2 id="specifications">Specifications</h2>
            <div className="table-wrap">
              <table className="data-table">
                <caption className="sr-only">Construction specifications</caption>
                <tbody>
                  {project.specifications.map((spec) => (
                    <tr key={spec.k}>
                      <td style={{ width: "34%" }}>
                        <strong>{spec.k}</strong>
                      </td>
                      <td>{spec.v}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <aside className="detail-aside">
            <div className="aside-card aside-card--glass">
              <h3>On this page</h3>
              <ul className="toc">
                {[
                  ["overview", "Overview"],
                  ["architecture", "Architecture"],
                  ["specifications", "Specifications"],
                  ["configurations", "Configurations & pricing"],
                  ["amenities", "Amenities"],
                  ["location", "Location advantages"],
                  ["floorplans", "Floor plans"],
                  ["progress", "Development progress"],
                  ["faq", "FAQ"],
                  ["enquiry", "Enquiry"],
                ].map(([anchor, label]) => (
                  <li key={anchor}>
                    <a href={`#${anchor}`}>{label}</a>
                  </li>
                ))}
              </ul>
            </div>

            <div className="aside-card">
              <h3>At a glance</h3>
              <ul className="aside-list">
                {[
                  ["Status", cta.label === "Explore Similar Projects" ? "Sold out" : project.stage],
                  ["Type", project.propertyType],
                  ["Configurations", project.configurations.join(", ")],
                  ["Area", project.areaRange],
                  ["Total units", String(project.units)],
                  ["Available", project.unitsAvailable ? String(project.unitsAvailable) : "None"],
                  ["Possession", project.possession],
                ].map(([k, v]) => (
                  <li key={k}>
                    <span className="k">{k}</span>
                    <span className="v">{v}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div
              className="aside-card"
              style={{ background: "var(--green-tint)", borderColor: "var(--green-line)" }}
            >
              <h3 style={{ color: "var(--green)" }}>{cta.label}</h3>
              <p className="small" style={{ marginBottom: 16 }}>
                Speak to the team that designed and built this development — not a call centre.
              </p>
              <Button variant="primary" size="sm" block onClick={() => setEnquiry(project)}>
                {cta.label}
              </Button>
            </div>
          </aside>
        </div>
      </Section>

      {/* ------------------------------------------------- configurations */}
      <Section tone="tint" id="configurations">
        <SectionHead
          eyebrow="Availability"
          title="Configurations & pricing"
          lead="All prices are base prices exclusive of registration, stamp duty and statutory charges."
        />
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Configuration</th>
                <th>Carpet / built-up area</th>
                <th>Plot</th>
                <th>Price</th>
                <th>Availability</th>
              </tr>
            </thead>
            <tbody>
              {project.configTable.map((row) => (
                <tr key={row.config}>
                  <td>
                    <strong>{row.config}</strong>
                  </td>
                  <td>{row.area}</td>
                  <td>{row.plot}</td>
                  <td>
                    <strong>{row.price}</strong>
                  </td>
                  <td>
                    {/sold/i.test(row.availability) ? (
                      <span className="badge badge--sold-out">{row.availability}</span>
                    ) : (
                      <span className="tag">{row.availability}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      {/* ------------------------------------------------------- amenities */}
      <Section id="amenities">
        <SectionHead eyebrow="What is included" title="Amenities" />
        <Stagger className="amenity-grid">
          {project.amenities.map((amenity) => (
            <Reveal key={amenity} className="amenity-item">
              <Icon name={amenityIcon(amenity)} />
              {amenity}
            </Reveal>
          ))}
        </Stagger>
      </Section>

      {/* -------------------------------------------------------- location */}
      <Section tone="surface" id="location">
        <div className="intro-grid">
          <Reveal preset="left">
            <Eyebrow>Connectivity</Eyebrow>
            <h2>Location advantages</h2>
            <p className="lead mb-8">Distances are measured by road from the site entrance.</p>
            <div className="loc-list">
              {project.locationAdvantages.map((item) => (
                <div key={item.name} className="loc-item">
                  <span className="name">
                    <Icon name="map-pin" />
                    {item.name}
                  </span>
                  <span className="dist">{item.dist}</span>
                </div>
              ))}
            </div>
          </Reveal>

          <Reveal preset="right" className="map-placeholder">
            <span className="map-placeholder__grid" />
            <span className="map-placeholder__road" style={{ left: 0, right: 0, top: "38%", height: 12 }} />
            <span className="map-placeholder__road" style={{ top: 0, bottom: 0, left: "62%", width: 9 }} />
            <span className="map-placeholder__pin">
              <span className="map-placeholder__dot">
                <Icon name="map-pin" />
              </span>
              <span className="map-placeholder__label">
                {project.name} · {project.city}
              </span>
            </span>
          </Reveal>
        </div>
      </Section>

      {/* ----------------------------------------------------- floor plans */}
      <Section tone="tint" id="floorplans">
        <SectionHead
          eyebrow="Layouts"
          title="Floor plans"
          lead="Indicative layouts for each configuration. Detailed dimensioned plans are shared on enquiry."
        />
        <div className="floorplan-viewer">
          <div className="floorplan-tabs" role="tablist" aria-label="Floor plan configurations">
            {project.configTable.map((row, index) => (
              <button
                key={row.config}
                type="button"
                role="tab"
                aria-selected={index === planIndex}
                className={`floorplan-tab${index === planIndex ? " is-active" : ""}`}
                onClick={() => setPlanIndex(index)}
              >
                <strong>{row.config}</strong>
                <span>{row.area}</span>
              </button>
            ))}
          </div>

          <div className="floorplan-stage fp-sheet">
            {samplePlan ? (
              <motion.div
                key={planIndex}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
                style={{ width: "100%" }}
              >
                <FloorPlanDrawing plan={samplePlan} locked layers={{ grid: false }} />
              </motion.div>
            ) : null}
          </div>
        </div>
        <p className="small mt-6">
          <Icon name="info" /> Indicative only. Fully dimensioned sets for these layouts are available
          in the <a href="/floor-plans">floor plan marketplace</a>.
        </p>
      </Section>

      {/* -------------------------------------------------------- progress */}
      <Section id="progress">
        <div className="why-grid">
          <Reveal preset="left">
            <Eyebrow>Transparency</Eyebrow>
            <h2>Development progress</h2>
            <p className="lead">
              Updated at the end of every month from the site engineer&apos;s report — not from the
              marketing team.
            </p>
            <div className="mt-8" style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              <StatusBadge status={project.status} />
              <Tag plain>{project.stage}</Tag>
              <Tag plain>Possession: {project.possession}</Tag>
            </div>
          </Reveal>

          <Reveal preset="right" className="progress-list">
            {project.progressItems.map((item) => (
              <div key={item.label} className="progress-row">
                <div className="progress-row__head">
                  <span className="label">{item.label}</span>
                  <span className="value">{item.value}%</span>
                </div>
                <div className="progress-track">
                  <motion.span
                    className="progress-fill"
                    initial={{ width: 0 }}
                    whileInView={{ width: `${item.value}%` }}
                    viewport={{ once: true, amount: 0.6 }}
                    transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
                  />
                </div>
              </div>
            ))}
          </Reveal>
        </div>
      </Section>

      {/* --------------------------------------------------------- gallery */}
      <Section tone="surface" id="gallery">
        <SectionHead
          eyebrow="Gallery"
          title="Images"
          action={<p className="small">Click any image to enlarge</p>}
        />
        <Stagger className="gallery-grid">
          {project.gallery.map((src, index) => (
            <motion.button
              key={src}
              type="button"
              className={`gallery-item ${["gallery-item--wide", "", "", "gallery-item--tall", "", "gallery-item--wide"][index] ?? ""}`}
              onClick={() => setLightbox(index)}
              aria-label={`Enlarge image ${index + 1}`}
              whileHover={{ scale: 1.01 }}
            >
              <SafeImage src={src} alt={`${project.name} — image ${index + 1}`} />
            </motion.button>
          ))}
        </Stagger>
      </Section>

      {/* ------------------------------------------------------------- FAQ */}
      <Section narrow id="faq">
        <SectionHead eyebrow="Questions" title="Frequently asked" />
        <Accordion items={project.faqs} />
      </Section>

      {/* --------------------------------------------------------- enquiry */}
      <Section tone="tint" id="enquiry">
        {soldOut ? (
          <>
            <SectionHead
              align="center"
              eyebrow="This development is sold out"
              title="Explore similar projects"
              lead={`${project.name} is complete and fully sold. These developments are closest in type, location and price.`}
            />
            <Stagger className="property-grid">
              {similar.map((item) => (
                <PropertyCard key={item.id} project={item} onEnquire={setEnquiry} />
              ))}
            </Stagger>
          </>
        ) : (
          <div className="contact-layout">
            <Reveal preset="left">
              <Eyebrow>Next step</Eyebrow>
              <h2>{cta.label}</h2>
              <p className="lead">
                Speak to the development team — not a call centre. We respond within one working day.
              </p>
              <div className="contact-info mt-10">
                <div className="contact-info__row">
                  <span className="contact-info__icon">
                    <Icon name="phone" />
                  </span>
                  <div>
                    <h3>Sales desk</h3>
                    <a href="tel:+911244567890">+91 124 456 7890</a>
                  </div>
                </div>
                <div className="contact-info__row">
                  <span className="contact-info__icon">
                    <Icon name="map-pin" />
                  </span>
                  <div>
                    <h3>Site office</h3>
                    <p>{project.location}</p>
                  </div>
                </div>
              </div>
            </Reveal>

            <Reveal preset="right" className="contact-panel">
              <Eyebrow>Enquiry</Eyebrow>
              <h3 style={{ fontSize: "1.4rem" }}>Register your interest</h3>
              <p className="small mb-8">
                One short form. A member of the development team will get back to you within a working
                day.
              </p>
              <Button variant="primary" size="lg" block icon="arrow-right" onClick={() => setEnquiry(project)}>
                {cta.label}
              </Button>
            </Reveal>
          </div>
        )}
      </Section>

      <Lightbox
        images={gallery}
        index={lightbox}
        onClose={() => setLightbox(null)}
        onIndexChange={setLightbox}
      />

      <EnquiryModal project={enquiry} onClose={() => setEnquiry(null)} />
    </PageTransition>
  );
}
