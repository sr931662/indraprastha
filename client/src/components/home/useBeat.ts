import { type RefObject, useEffect, useState } from "react";
import { STACKED } from "@/components/maquette/shots";

/**
 * Which part of the story is being read.
 *
 * Elements carrying `data-beat` are watched against a single horizontal line
 * across the viewport; whichever one the line passes through is current. One
 * observer, no scroll handler, and React re-renders only when the answer
 * changes.
 */
export function useBeat(root: RefObject<HTMLElement | null>, initial: string): string {
  const [beat, setBeat] = useState(initial);

  useEffect(() => {
    const node = root.current;
    if (!node || typeof IntersectionObserver === "undefined") return;

    const wide = window.matchMedia(`(min-width: ${STACKED}px)`);
    let observer: IntersectionObserver | undefined;

    const watch = () => {
      observer?.disconnect();
      // Narrow screens give the top half to the model, so the reading line drops.
      const line = wide.matches ? 55 : 74;
      observer = new IntersectionObserver(
        (entries) => {
          const hit = entries.find((entry) => entry.isIntersecting);
          const next = hit && (hit.target as HTMLElement).dataset.beat;
          if (next) setBeat(next);
        },
        { rootMargin: `-${line}% 0px -${100 - line}% 0px` },
      );
      node.querySelectorAll("[data-beat]").forEach((element) => observer!.observe(element));
    };

    watch();
    wide.addEventListener("change", watch);
    return () => {
      wide.removeEventListener("change", watch);
      observer?.disconnect();
    };
  }, [root]);

  return beat;
}
