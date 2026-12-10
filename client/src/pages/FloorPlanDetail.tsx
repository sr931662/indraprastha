import { useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { Seo } from "@/components/layout/Seo";
import { PageTransition, Reveal, Stagger } from "@/motion";
import { Breadcrumbs, Section, SectionHead } from "@/components/ui/Blocks";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Eyebrow, Rating, Tag } from "@/components/ui/Chips";
import { Accordion } from "@/components/ui/Disclosure";
import { EmptyState, SectionLoader } from "@/components/ui/Feedback";
import { CadViewer } from "@/components/floorplan/CadViewer";
import { CheckoutModal } from "@/components/floorplan/CheckoutModal";
import { PlanCard } from "@/components/cards";
import { usePlan, usePlans } from "@/hooks";
import { useLicenceStore } from "@/store/licences";
import { licenceTiers } from "@/data/site";
import { formatArea, formatDate, formatINR } from "@/lib/format";
import { toast } from "@/store/toasts";
import type { LicenceTierId } from "@/types";

const FAQS = [
  {
    q: "Why can I only see part of the plan?",
    a: "The preview is a genuinely reduced drawing — room names, dimensions, door and window detail and the furniture, electrical and plumbing layers are never sent to your browser until a licence is issued. One sample room is drawn in full so you can judge the quality of the drafting before paying.",
  },
  {
    q: "Can this plan be built as-is?",
    a: "It has been built at least once. That said, every plot has its own setbacks, orientation and local bylaws, so a licensed engineer should review the set against your site before submission. We offer that as a fixed-fee adaptation.",
  },
  {
    q: "What happens after payment?",
    a: "The viewer unlocks every layer immediately and all included formats become downloadable. Your copy carries your licence ID in the title block rather than a preview watermark.",
  },
  {
    q: "Can I get a refund?",
    a: "Because the files are delivered instantly, licences are non-refundable once downloaded. If a set has an error we will correct it or refund in full — that has happened twice in four years.",
  },
  {
    q: "Do I own the copyright?",
    a: "No. You hold a licence to build from the drawings under the terms of the tier you chose. Copyright stays with the author. Even the Extended licence does not permit reselling the plan set itself.",
  },
];

const PERMISSIONS: [string, [boolean, boolean, boolean]][] = [
  ["Build on one plot", [true, true, true]],
  ["Use in a client project", [false, true, true]],
  ["Unlimited builds", [false, false, true]],
  ["Modify and rebrand", [false, false, true]],
  ["Editable source files", [false, true, true]],
  ["Resell the plan set itself", [false, false, false]],
];

const FILE_META: Record<string, { size: string; name: string }> = {
  DWG: { size: "4.2 MB", name: "Editable CAD drawing set" },
  DXF: { size: "6.8 MB", name: "Universal CAD exchange" },
  PDF: { size: "1.9 MB", name: "Printable sheets at 1:100" },
  RVT: { size: "18.4 MB", name: "Revit model with families" },
};

export default function FloorPlanDetail() {
  const { id } = useParams<{ id: string }>();
  const { data: plan, isPending, isError } = usePlan(id);
  const [tierId, setTierId] = useState<LicenceTierId>("commercial");
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  const licence = useLicenceStore((state) => (id ? state.licences[id] : undefined));
  const revokeAll = useLicenceStore((state) => state.revokeAll);
  const owned = Boolean(licence);

  const { data: allPlans } = usePlans({ sort: "popular" });
  const related = useMemo(
    () =>
      (allPlans ?? [])
        .filter(
          (p) =>
            p.id !== plan?.id &&
            (p.category === plan?.category || p.infrastructure === plan?.infrastructure),
        )
        .slice(0, 3),
    [allPlans, plan],
  );

  const tier = licenceTiers.find((t) => t.id === tierId)!;
  const price = plan ? Math.round(plan.price * tier.mult) : 0;
  const mrp = plan ? Math.round(plan.mrp * tier.mult) : 0;

  if (isPending) return <SectionLoader label="Loading plan" />;

  if (isError || !plan) {
    return (
      <PageTransition>
        <Seo title="Plan not found" description="That drawing set could not be found." noIndex />
        <Section>
          <h1 className="sr-only">Not found</h1>
          <EmptyState
            level={2}
            title="Plan not found"
            message="That drawing set may have been retired or renamed."
          />
          <div className="text-center mt-8">
            <ButtonLink to="/floor-plans" variant="primary" icon="arrow-right">
              Browse the marketplace
            </ButtonLink>
          </div>
        </Section>
      </PageTransition>
    );
  }

  const specs: [string, string][] = [
    ["Total surface area", formatArea(plan.builtUpArea)],
    ["Carpet area", formatArea(plan.carpetArea)],
    ["Overall dimensions", `${plan.dim.w} × ${plan.dim.d} ft`],
    ["Infrastructure type", plan.infrastructure],
    ["Category", plan.category],
    ["Design style", plan.style],
    ["Levels", `${plan.floors} ${plan.floors > 1 ? "storeys" : "storey"}`],
    [
      "Configuration",
      plan.bedrooms
        ? `${plan.bedrooms} bed · ${plan.bathrooms} bath`
        : `${plan.bathrooms} washrooms`,
    ],
    ["Recommended facing", plan.facing],
    ["Flooring", plan.flooring.join(", ")],
    ["Formats included", plan.formats.join(", ")],
    ["Published", formatDate(plan.released)],
  ];

  return (
    <PageTransition>
      <Seo
        title={`${plan.name} — ${plan.code}`}
        description={plan.excerpt}
        path={`/floor-plans/${plan.id}`}
        type="article"
      />

      <section
        className="section"
        style={{ paddingTop: "calc(var(--nav-h) + 34px)", paddingBottom: 0 }}
      >
        <div className="container container--wide">
          <Breadcrumbs
            items={[{ label: "Floor Plan Marketplace", to: "/floor-plans" }, { label: plan.name }]}
          />

          <Reveal className="mb-8" style={{ maxWidth: 760 }}>
            <div className="chip-row mb-4">
              <Tag>{plan.category}</Tag>
              <Tag plain>{plan.infrastructure}</Tag>
              <Tag plain>{plan.code}</Tag>
              <Rating value={plan.rating} reviews={plan.reviews} sales={plan.sales} />
            </div>
            <h1 style={{ fontSize: "clamp(1.9rem,3.6vw,2.9rem)", marginBottom: 12 }}>
              {plan.name}
            </h1>
            <p className="lead" style={{ margin: 0 }}>
              {plan.excerpt}
            </p>
          </Reveal>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 26 }}>
        <div className="container container--wide">
          <div className="detail-layout" style={{ gridTemplateColumns: "minmax(0,1fr) 340px" }}>
            <div style={{ minWidth: 0 }}>
              <CadViewer plan={plan} locked={!owned} onUnlock={() => setCheckoutOpen(true)} />

              <h2 className="mt-12" style={{ fontSize: "clamp(1.4rem,2.2vw,1.85rem)" }}>
                About this plan
              </h2>
              <p className="detail-body" style={{ maxWidth: "70ch" }}>
                {plan.description}
              </p>

              <h2 className="mt-10" style={{ fontSize: "clamp(1.4rem,2.2vw,1.85rem)" }}>
                Specifications
              </h2>
              <dl className="spec-grid mt-6">
                {specs.map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>

              <h2 className="mt-10" style={{ fontSize: "clamp(1.4rem,2.2vw,1.85rem)" }}>
                What you receive
              </h2>
              <ul className="detail-body" style={{ maxWidth: "70ch" }}>
                {[
                  "Fully dimensioned floor plans for every level at 1:100",
                  "Wall, door and window schedules with opening sizes",
                  "Furniture layout and flooring specification per room",
                  "Electrical points and plumbing run drawings",
                  "Editable CAD source so your engineer can adapt it",
                  `Compliance notes: ${plan.compliance.join(", ")}`,
                ].map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>

              <h2 className="mt-10" style={{ fontSize: "clamp(1.4rem,2.2vw,1.85rem)" }}>
                Licence &amp; usage
              </h2>
              <div className="table-wrap mt-6">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Permission</th>
                      {licenceTiers.map((t) => (
                        <th key={t.id}>{t.name}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {PERMISSIONS.map(([label, allowed]) => (
                      <tr key={label}>
                        <td>
                          <strong>{label}</strong>
                        </td>
                        {allowed.map((ok, i) => (
                          <td key={i}>
                            <span style={{ color: ok ? "var(--green)" : "var(--text-faint)" }}>
                              <Icon
                                name={ok ? "check" : "close"}
                                title={ok ? "Included" : "Not included"}
                              />
                            </span>
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <h2 className="mt-10" style={{ fontSize: "clamp(1.4rem,2.2vw,1.85rem)" }}>
                Questions
              </h2>
              <div className="mt-6">
                <Accordion items={FAQS} />
              </div>
            </div>

            {/* ------------------------------------------------ buy panel -- */}
            <aside>
              <div className="buy-panel">
                {owned && licence ? (
                  <>
                    <div className="cert">
                      <div className="cert__head">
                        <Icon name="shield-check" />
                        Licence active
                      </div>
                      <div className="cert__rows">
                        <div>
                          <span className="k">Plan</span>
                          <span className="v">{plan.code}</span>
                        </div>
                        <div>
                          <span className="k">Licence</span>
                          <span className="v">
                            {licenceTiers.find((t) => t.id === licence.tier)?.name}
                          </span>
                        </div>
                        <div>
                          <span className="k">Licensee</span>
                          <span className="v">{licence.buyer}</span>
                        </div>
                        <div>
                          <span className="k">Licence ID</span>
                          <span className="v mono">{licence.licenceId}</span>
                        </div>
                        <div>
                          <span className="k">Issued</span>
                          <span className="v">
                            {new Date(licence.purchasedAt).toLocaleDateString("en-IN", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })}
                          </span>
                        </div>
                      </div>
                    </div>

                    <h3
                      className="mt-8"
                      style={{
                        fontSize: ".72rem",
                        letterSpacing: ".14em",
                        textTransform: "uppercase",
                        color: "var(--text-faint)",
                      }}
                    >
                      Your files
                    </h3>
                    <div className="download-list mt-4">
                      {plan.formats.map((format) => (
                        <button
                          key={format}
                          type="button"
                          className="download-item"
                          onClick={() =>
                            toast.show(
                              "Download started",
                              `${plan.code}.${format.toLowerCase()} — licensed copy.`,
                              "download",
                            )
                          }
                        >
                          <span className="download-item__ext">{format}</span>
                          <span className="download-item__meta">
                            <strong>
                              {plan.code}.{format.toLowerCase()}
                            </strong>
                            <span>
                              {FILE_META[format]?.name} · {FILE_META[format]?.size}
                            </span>
                          </span>
                          <Icon name="download" />
                        </button>
                      ))}
                    </div>

                    <div className="buy-panel__trust mt-8">
                      <div>
                        <Icon name="check-circle" />
                        All layers unlocked in the viewer
                      </div>
                      <div>
                        <Icon name="check-circle" />
                        Free revisions for 12 months
                      </div>
                    </div>

                    <ButtonLink
                      to={`/contact?enquiry=Architecture&project=${encodeURIComponent(plan.name)}`}
                      variant="ghost"
                      block
                      className="mt-6"
                    >
                      Request an adaptation
                    </ButtonLink>

                    <Button
                      variant="ghost"
                      size="sm"
                      block
                      className="mt-4"
                      onClick={() => {
                        revokeAll();
                        toast.show("Demo licences cleared", "Every plan is locked again.", "info");
                      }}
                    >
                      Reset demo licence
                    </Button>
                  </>
                ) : (
                  <>
                    <Eyebrow>Licence this plan</Eyebrow>
                    <div className="buy-panel__price">
                      <span className="amount">{formatINR(price)}</span>
                      <span className="mrp">{formatINR(mrp)}</span>
                    </div>
                    <span className="buy-panel__save">
                      Save {Math.round((1 - price / mrp) * 100)}%
                    </span>
                    <p className="small mt-4" style={{ marginBottom: 18 }}>
                      One-time payment. The licence never expires.
                    </p>

                    <div className="license-tiers">
                      {licenceTiers.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          className={`license-tier${t.id === tierId ? " is-selected" : ""}`}
                          aria-pressed={t.id === tierId}
                          data-tier={t.id}
                          onClick={() => setTierId(t.id)}
                        >
                          {t.popular ? (
                            <span className="license-tier__popular">Most chosen</span>
                          ) : null}
                          <span className="license-tier__head">
                            <span className="license-tier__name">{t.name}</span>
                            <span className="license-tier__price">
                              {formatINR(Math.round(plan.price * t.mult))}
                            </span>
                          </span>
                          <p className="license-tier__blurb">{t.blurb}</p>
                        </button>
                      ))}
                    </div>

                    <Button
                      variant="primary"
                      size="lg"
                      block
                      icon="arrow-right"
                      className="mt-6"
                      onClick={() => setCheckoutOpen(true)}
                    >
                      Unlock full plan
                    </Button>

                    <div className="buy-panel__trust">
                      <div>
                        <Icon name="check-circle" />
                        Instant download after payment
                      </div>
                      <div>
                        <Icon name="check-circle" />
                        {plan.formats.join(", ")} included
                      </div>
                      <div>
                        <Icon name="shield-check" />
                        Watermark removed on your copy
                      </div>
                    </div>

                    <ul className="license-detail mt-6">
                      {tier.includes.map((item) => (
                        <li key={item} className="yes">
                          <Icon name="check" />
                          <span>{item}</span>
                        </li>
                      ))}
                      {tier.excludes.map((item) => (
                        <li key={item} className="no">
                          <Icon name="close" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
            </aside>
          </div>
        </div>
      </section>

      {related.length ? (
        <Section>
          <SectionHead
            eyebrow="Similar plans"
            title="You may also license"
            action={
              <ButtonLink to="/floor-plans" variant="ghost" icon="arrow-right">
                All plans
              </ButtonLink>
            }
          />
          <Stagger className="plan-grid">
            {related.map((item) => (
              <PlanCard key={item.id} plan={item} />
            ))}
          </Stagger>
        </Section>
      ) : null}

      <CheckoutModal
        plan={plan}
        tier={tier}
        price={price}
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        onPurchased={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      />
    </PageTransition>
  );
}
