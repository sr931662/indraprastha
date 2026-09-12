import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon, type IconName } from "@/components/ui/Icon";
import { ButtonLink } from "@/components/ui/Button";
import { IconButton } from "@/components/ui/Button";
import { StatsRow } from "@/components/ui/Blocks";
import { EASE_OUT } from "@/motion/variants";
import { pad2 } from "@/lib/format";
import { imagePool, stats } from "@/data/site";

const SLIDES = [
  { src: imagePool.heroA, alt: "Contemporary residence with timber and glass facade set among mature trees" },
  { src: imagePool.heroB, alt: "Modern white villa with deep terraces and landscaped garden" },
  { src: imagePool.heroC, alt: "Low-slung contemporary house with large glazed openings at dusk" },
];

interface FloatCard {
  key: string;
  icon: IconName;
  title: string;
  desc: string;
  className: string;
  delay: number;
}

const CARDS: FloatCard[] = [
  {
    key: "residential",
    icon: "home",
    title: "Residential",
    desc: "Spaces that inspire",
    className: "hero-card--residential",
    delay: 0.55,
  },
  {
    key: "commercial",
    icon: "building",
    title: "Commercial",
    desc: "Spaces that grow",
    className: "hero-card--commercial",
    delay: 0.68,
  },
  {
    key: "design",
    icon: "drafting",
    title: "Architectural Design",
    desc: "Ideas into landmarks",
    className: "hero-card--design",
    delay: 0.81,
  },
  {
    key: "sustainable",
    icon: "leaf",
    title: "Sustainable Construction",
    desc: "For a greener tomorrow",
    className: "hero-card--sustainable",
    delay: 0.94,
  },
];

const AUTOPLAY_MS = 6500;

export function Hero() {
  const [index, setIndex] = useState(0);
  const timer = useRef<number | undefined>(undefined);

  const go = useCallback((next: number) => {
    setIndex((current) => {
      void current;
      return (next + SLIDES.length) % SLIDES.length;
    });
  }, []);

  // Autoplay pauses when the tab is hidden so it does not run in the background.
  useEffect(() => {
    const start = () => {
      window.clearInterval(timer.current);
      timer.current = window.setInterval(() => setIndex((i) => (i + 1) % SLIDES.length), AUTOPLAY_MS);
    };
    const onVisibility = () => (document.hidden ? window.clearInterval(timer.current) : start());

    start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(timer.current);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [index]);

  return (
    <section className="hero" aria-labelledby="heroTitle">
      <div className="ambient hero__ambient" aria-hidden="true">
        <span className="ambient__blob ambient__blob--warm ambient__blob--a" />
        <span className="ambient__blob ambient__blob--green ambient__blob--b" />
        <svg className="ambient__leaf" viewBox="0 0 400 400" fill="none">
          <path d="M40 380C10 260 60 60 380 20c20 200-60 340-240 340-50 0-80-20-100 20Z" fill="currentColor" />
          <path d="M40 380C90 260 180 180 320 120" stroke="rgba(255,255,255,.5)" strokeWidth={3} />
        </svg>
      </div>

      <div className="container container--wide hero__inner">
        <div className="hero__copy">
          <motion.span
            className="hero__pill"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE_OUT }}
          >
            <Icon name="leaf" />
            Building Better Tomorrow
          </motion.span>

          <h1 className="hero__title" id="heroTitle">
            <motion.span
              initial={{ opacity: 0, y: 26 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease: EASE_OUT, delay: 0.06 }}
            >
              Dream Spaces.
            </motion.span>
            <motion.span
              className="line-2"
              initial={{ opacity: 0, y: 26 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease: EASE_OUT, delay: 0.16 }}
            >
              <span className="underline-brush">Stronger Futures.</span>
            </motion.span>
          </h1>

          <motion.p
            className="hero__lead"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: EASE_OUT, delay: 0.28 }}
          >
            Where civil engineering precision meets architectural creativity to shape spaces built
            for tomorrow.
          </motion.p>

          <motion.div
            className="hero__actions"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: EASE_OUT, delay: 0.38 }}
          >
            <ButtonLink to="/projects" variant="primary" size="lg" icon="arrow-right">
              Explore Our Work
            </ButtonLink>
            <ButtonLink to="/contact" variant="ghost" size="lg" className="btn--play">
              <span className="btn__icon">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M8 5.5v13l11-6.5-11-6.5Z" fill="currentColor" />
                </svg>
              </span>
              Start a Conversation
            </ButtonLink>
          </motion.div>

          <StatsRow items={stats} className="hero__stats" />
        </div>

        <div className="hero__stage">
          <motion.p
            className="hero__script"
            initial={{ opacity: 0, rotate: -8 }}
            animate={{ opacity: 1, rotate: -3 }}
            transition={{ duration: 0.8, ease: EASE_OUT, delay: 0.5 }}
          >
            Spaces
            <br />
            People
            <br />
            Belong&nbsp;To
          </motion.p>

          <motion.div
            className="hero__frame"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.9, ease: EASE_OUT, delay: 0.1 }}
          >
            <div className="hero__photo">
              <AnimatePresence initial={false}>
                <motion.img
                  key={SLIDES[index]!.src}
                  src={SLIDES[index]!.src}
                  alt={SLIDES[index]!.alt}
                  className="is-active"
                  initial={{ opacity: 0, scale: 1.06 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ opacity: { duration: 0.9 }, scale: { duration: 8, ease: "linear" } }}
                  onError={(event) => event.currentTarget.classList.add("img-failed")}
                />
              </AnimatePresence>
            </div>
          </motion.div>

          {CARDS.map((card) => (
            <motion.div
              key={card.key}
              className={`hero-card ${card.className}`}
              initial={{ opacity: 0, y: 22, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.6, ease: EASE_OUT, delay: card.delay }}
              whileHover={{ y: -5, scale: 1.02 }}
              style={{ animation: "none" }}
            >
              <span className="hero-card__icon">
                <Icon name={card.icon} />
              </span>
              <span>
                <span className="hero-card__title">{card.title}</span>
                <span className="hero-card__desc">{card.desc}</span>
              </span>
            </motion.div>
          ))}
        </div>
      </div>

      <div className="container container--wide">
        <motion.div
          className="hero__foot"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.6, delay: 1 }}
        >
          <p className="hero__tagline">Engineered today. For a brighter tomorrow.</p>

          <div className="hero__slider-nav">
            <span className="slider-count">
              <span className="current">{pad2(index + 1)}</span>
              <span className="rule" />
              <span>{pad2(SLIDES.length)}</span>
            </span>
            <IconButton name="arrow-left" label="Previous image" onClick={() => go(index - 1)} />
            <IconButton name="arrow-right" label="Next image" solid onClick={() => go(index + 1)} />
          </div>
        </motion.div>
      </div>
    </section>
  );
}
