import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Seo } from "@/components/layout/Seo";
import { PageTransition } from "@/motion";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Eyebrow } from "@/components/ui/Chips";
import { EASE_OUT } from "@/motion/variants";

const LINKS = [
  { label: "Home", to: "/" },
  { label: "Completed Projects", to: "/projects" },
  { label: "Turn-Key Projects", to: "/turnkey" },
  { label: "Floor Plans", to: "/floor-plans" },
  { label: "Services", to: "/services" },
  { label: "Journal", to: "/journal" },
  { label: "Contact", to: "/contact" },
];

export default function NotFound() {
  const [term, setTerm] = useState("");
  const navigate = useNavigate();

  return (
    <PageTransition>
      <Seo
        title="Page Not Found"
        description="The page you are looking for could not be found. Browse our projects, services or journal instead."
        noIndex
      />

      <section className="error-page">
        <div className="ambient" aria-hidden="true">
          <span
            className="ambient__blob ambient__blob--green"
            style={{ width: 560, height: 560, top: -200, left: -180, opacity: 0.35 }}
          />
          <span
            className="ambient__blob ambient__blob--warm"
            style={{ width: 480, height: 480, bottom: -240, right: -140 }}
          />
          <span className="ambient__grid" />
        </div>

        <div className="container error-page__inner">
          <Eyebrow>Error 404</Eyebrow>

          <motion.div
            className="error-code"
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.7, ease: EASE_OUT }}
          >
            404
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: EASE_OUT, delay: 0.12 }}
          >
            <h1 style={{ fontSize: "clamp(1.8rem,3.6vw,2.6rem)" }}>This drawing is not in the set.</h1>
            <p className="lead mx-auto">
              The page you were looking for has been moved, renamed or never existed. Nothing
              structural has failed — just a broken link.
            </p>

            <form
              className="search-hero-form mx-auto mt-10"
              role="search"
              onSubmit={(event) => {
                event.preventDefault();
                navigate(`/search?q=${encodeURIComponent(term)}`);
              }}
            >
              <Icon name="search" />
              <label className="sr-only" htmlFor="notFoundSearch">
                Search the site
              </label>
              <input
                id="notFoundSearch"
                type="search"
                placeholder="Search projects, plans or journal…"
                value={term}
                onChange={(event) => setTerm(event.target.value)}
              />
              <Button variant="primary" type="submit">
                Search
              </Button>
            </form>

            <div className="error-links">
              {LINKS.map((link) => (
                <ButtonLink key={link.to} to={link.to} variant="ghost" size="sm">
                  {link.label}
                </ButtonLink>
              ))}
            </div>
          </motion.div>
        </div>
      </section>
    </PageTransition>
  );
}
