import { useReducedMotion } from "framer-motion";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { canRunLive } from "./assets";
import type { Maquette } from "./engine";
import { framing, type ModelId, type Scene, type Still } from "./shots";
import "./stage.css";

interface MaquetteStageProps {
  scene: Scene;
  /** Section plane position while a sliding scene is showing. */
  cut?: number;
  /** `story` pins a full view; `page` is a shorter header for inner pages. */
  size?: "story" | "page";
  /** On screen at load: fetch the poster first. */
  priority?: boolean;
  children: ReactNode;
}

type Mode = "poster" | "live" | "stills";

const POSTER: Record<ModelId, Still> = { house: "hero", district: "district" };

const ALT: Record<ModelId, string> = {
  house:
    "Architect's model of a gabled house: navy zinc roof, a gold and navy lattice in the glazed gable, a brick jaali wing with a pool, and a garden wall with an arch",
  district:
    "Architect's model of a district on one board: laid-out plots and gabled homes, an institutional campus around a court, and a commercial tower",
};

const still = (name: string) => `${import.meta.env.BASE_URL}maquette/${name}.webp`;

/**
 * Holds a model still while a section of the page scrolls past it.
 *
 * Three levels, each complete on its own:
 *   poster  a Cycles render, in the first paint, framed as the model will be
 *   live    the WebGL model, fetched when the stage is near, fading in over it
 *   stills  renders of each scene, if WebGL is missing, fails, or is unwanted
 *
 * Text never waits for any of them.
 */
export function MaquetteStage({
  scene,
  cut = 0,
  size = "story",
  priority = false,
  children,
}: MaquetteStageProps) {
  const reduced = Boolean(useReducedMotion());
  const root = useRef<HTMLDivElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const note = useRef<HTMLSpanElement>(null);
  const engine = useRef<Maquette | null>(null);
  const latest = useRef({ scene, cut });
  const [capable] = useState(canRunLive);
  const [mode, setMode] = useState<Mode>(capable ? "poster" : "stills");
  const [frame, setFrame] = useState(() => framing(window.innerWidth, window.innerHeight - 97));
  const poster = POSTER[scene.model];

  useEffect(() => {
    latest.current = { scene, cut };
    engine.current?.cut(cut);
    engine.current?.show(scene);
  }, [scene, cut]);

  // The poster follows the view's size before there is any engine to ask.
  useEffect(() => {
    const node = view.current;
    if (!node || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry!.contentRect;
      setFrame(framing(width, height));
      engine.current?.resize(width, height);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!capable) return;

    let cancelled = false;
    let visibility: IntersectionObserver | undefined;
    let cancelIdle: (() => void) | undefined;

    const start = async () => {
      try {
        const { Maquette: Engine } = await import("./engine");
        if (cancelled) return;
        const instance = await Engine.create({
          scene: latest.current.scene,
          canvas: canvas.current!,
          note: note.current!,
          still: reduced,
          onLost: () => setMode("stills"),
        });
        if (cancelled) {
          instance.dispose();
          return;
        }
        engine.current = instance;
        const { clientWidth, clientHeight } = view.current!;
        instance.resize(clientWidth, clientHeight);
        instance.cut(latest.current.cut);
        instance.show(latest.current.scene);
        visibility = new IntersectionObserver(([entry]) =>
          instance.setVisible(entry!.isIntersecting),
        );
        visibility.observe(root.current!);
        if (import.meta.env.DEV || window.location.search.includes("probe")) {
          const w = window as Window & { __maquettes?: Set<Maquette> };
          (w.__maquettes ??= new Set()).add(instance);
        }
        setMode("live");
      } catch (error) {
        // A missing file or a driver refusal costs the visitor the motion only.
        console.warn("Live model unavailable; showing stills.", error);
        if (!cancelled) setMode("stills");
      }
    };

    // Not before the stage is within a screen or so, and then only when idle:
    // a page with three stages must not load three models up front.
    const near = new IntersectionObserver(
      ([entry]) => {
        if (!entry!.isIntersecting) return;
        near.disconnect();
        // Safari has no requestIdleCallback.
        if ("requestIdleCallback" in window) {
          const handle = window.requestIdleCallback(() => void start(), { timeout: 1500 });
          cancelIdle = () => window.cancelIdleCallback(handle);
        } else {
          const handle = setTimeout(() => void start(), 400);
          cancelIdle = () => clearTimeout(handle);
        }
      },
      { rootMargin: "90% 0px" },
    );
    near.observe(root.current!);

    return () => {
      cancelled = true;
      near.disconnect();
      cancelIdle?.();
      visibility?.disconnect();
      const instance = engine.current;
      if (instance) {
        (window as Window & { __maquettes?: Set<Maquette> }).__maquettes?.delete(instance);
        instance.dispose();
      }
      engine.current = null;
    };
  }, [capable, reduced]);

  // Pointer depth, desktop only: a degree or two, enough to feel it is there.
  useEffect(() => {
    const node = root.current;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    if (!node || mode !== "live" || !fine) return;
    const move = (event: PointerEvent) =>
      engine.current?.point(
        (event.clientX / window.innerWidth) * 2 - 1,
        (event.clientY / window.innerHeight) * 2 - 1,
      );
    node.addEventListener("pointermove", move, { passive: true });
    return () => node.removeEventListener("pointermove", move);
  }, [mode]);

  // Drag to turn. Vertical touch still scrolls the page (touch-action: pan-y).
  const drag = useRef<number | null>(null);

  const place = {
    height: `${100 / frame.zoom}%`,
    left: `${50 + frame.shiftX * 100}%`,
    top: `${50 + frame.shiftY * 100}%`,
  };
  // Without WebGL each scene is its own render; keep the last one while the
  // next loads by only ever mounting what the current scene asks for.
  const fallback = mode === "stills" && scene.still !== poster ? scene.still : null;

  return (
    <div
      ref={root}
      className="stage"
      data-mode={mode}
      data-size={size}
      data-tone={scene.night ? "dark" : "light"}
    >
      <div
        ref={view}
        className="stage__view"
        onPointerDown={(event) => {
          if (mode !== "live") return;
          drag.current = event.clientX;
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          if (drag.current === null) return;
          engine.current?.turn((drag.current - event.clientX) * 0.28);
          drag.current = event.clientX;
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      >
        <img
          className="stage__still"
          src={still(poster)}
          // Mirrored by the preload in index.html.
          srcSet={`${still(`${poster}-sm`)} 1080w, ${still(poster)} 1920w`}
          sizes="(max-width: 899px) 540px, 1600px"
          alt={ALT[scene.model]}
          width={1920}
          height={1120}
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : "auto"}
          data-on={mode === "poster" || (mode === "stills" && !fallback)}
          style={place}
        />
        {fallback ? (
          <img
            key={fallback}
            className="stage__still"
            src={still(fallback)}
            alt=""
            data-on="true"
            style={place}
          />
        ) : null}
        <canvas ref={canvas} className="stage__canvas" aria-hidden="true" />
        <span ref={note} className="stage__note" data-on="false" aria-hidden="true" />
      </div>
      <div className="stage__content">{children}</div>
    </div>
  );
}
