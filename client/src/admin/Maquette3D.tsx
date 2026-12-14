import { useReducedMotion } from "framer-motion";
import { useEffect, useRef, useState } from "react";

import { canRunLive } from "@/components/maquette/assets";
import type { Maquette } from "@/components/maquette/engine";
import type { Scene } from "@/components/maquette/shots";

/**
 * The studio's architectural model, in the console.
 *
 * The same Blender-built district and house the public site uses — one asset
 * pipeline, one identity. Three levels, each complete on its own:
 *
 *   poster  the Cycles render for the scene, painted immediately
 *   live    the WebGL model, loaded only when on screen and the browser is
 *           idle, fading in over the poster; it renders only while moving
 *   stills  the renders alone, when WebGL is missing, weak, fails, or when
 *           the user asks for reduced motion
 *
 * The scene is a prop, so a dashboard control (a category, a stage) can move
 * the camera to the part of the model it is about.
 */

const still = (name: string) => `${import.meta.env.BASE_URL}maquette/${name}.webp`;

type Mode = "poster" | "live" | "stills";

export function Maquette3D({ scene, label }: { scene: Scene; label: string }) {
  const reduced = Boolean(useReducedMotion());
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const note = useRef<HTMLSpanElement>(null);
  const engine = useRef<Maquette | null>(null);
  const latest = useRef(scene);
  const [capable] = useState(() => !reduced && canRunLive());
  const [mode, setMode] = useState<Mode>(capable ? "poster" : "stills");

  useEffect(() => {
    if (!capable) return;
    let cancelled = false;
    let resize: ResizeObserver | undefined;
    let visibility: IntersectionObserver | undefined;
    let idle: number | undefined;

    const start = async () => {
      try {
        const { Maquette: Engine } = await import("@/components/maquette/engine");
        if (cancelled) return;
        const instance = await Engine.create({
          scene: latest.current,
          canvas: canvas.current!,
          note: note.current!,
          still: false,
          onLost: () => setMode("stills"),
        });
        if (cancelled) return instance.dispose();
        engine.current = instance;
        const node = root.current!;
        instance.resize(node.clientWidth, node.clientHeight);
        instance.show(latest.current);
        let onScreen = true;
        // Resizing clears the drawing buffer, and the engine only draws while
        // something moves — so wake it, or a resized window shows an empty board.
        resize = new ResizeObserver(() => {
          instance.resize(node.clientWidth, node.clientHeight);
          instance.setVisible(onScreen);
        });
        resize.observe(node);
        visibility = new IntersectionObserver(([entry]) => {
          onScreen = entry!.isIntersecting;
          instance.setVisible(onScreen);
        });
        visibility.observe(node);
        setMode("live");
      } catch (error) {
        console.warn("Live model unavailable; showing renders.", error);
        if (!cancelled) setMode("stills");
      }
    };

    const near = new IntersectionObserver(([entry]) => {
      if (!entry!.isIntersecting) return;
      near.disconnect();
      // Safari has no requestIdleCallback.
      idle =
        typeof window.requestIdleCallback === "function"
          ? window.requestIdleCallback(() => void start(), { timeout: 1500 })
          : window.setTimeout(() => void start(), 400);
    });
    near.observe(root.current!);

    return () => {
      cancelled = true;
      near.disconnect();
      if (idle !== undefined) {
        if (typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(idle);
        window.clearTimeout(idle);
      }
      resize?.disconnect();
      visibility?.disconnect();
      engine.current?.dispose();
      engine.current = null;
    };
  }, [capable]);

  useEffect(() => {
    latest.current = scene;
    engine.current?.show(scene);
  }, [scene]);

  // A degree or two of pointer depth on fine pointers: enough to feel it is there.
  useEffect(() => {
    const node = root.current;
    if (
      !node ||
      mode !== "live" ||
      !window.matchMedia("(hover: hover) and (pointer: fine)").matches
    )
      return;
    const move = (event: PointerEvent) => {
      const box = node.getBoundingClientRect();
      engine.current?.point(
        ((event.clientX - box.left) / box.width) * 2 - 1,
        ((event.clientY - box.top) / box.height) * 2 - 1,
      );
    };
    node.addEventListener("pointermove", move, { passive: true });
    return () => node.removeEventListener("pointermove", move);
  }, [mode]);

  // Each scene has its own Cycles render, framed as the live camera frames it.
  const image = scene.still;

  return (
    <div ref={root} className="adm-maquette" data-mode={mode} role="img" aria-label={label}>
      <img key={image} className="adm-maquette__still" src={still(image)} alt="" loading="lazy" />
      <canvas ref={canvas} className="adm-maquette__canvas" aria-hidden="true" />
      <span ref={note} className="adm-maquette__note" aria-hidden="true" />
    </div>
  );
}
