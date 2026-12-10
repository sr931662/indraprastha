import { useEffect } from "react";
import { useLocation } from "react-router-dom";

/**
 * Takes links like `/#approach` from another page to the right place.
 *
 * The router restores hash positions as soon as the location changes, but the
 * layout keeps the previous page mounted for its exit, so the target does not
 * exist yet. And once it does, projects and services loading above it push it
 * down the page. So the target is held in place until things settle, or until
 * the visitor scrolls, whichever comes first.
 */
export function useHashScroll() {
  const { hash, key } = useLocation();
  useEffect(() => {
    if (!hash) return;
    const go = () =>
      document
        .getElementById(decodeURIComponent(hash.slice(1)))
        ?.scrollIntoView({ behavior: "instant" });

    const frame = requestAnimationFrame(go);
    const observer = new ResizeObserver(go);
    observer.observe(document.body);
    const stop = () => observer.disconnect();
    const timer = setTimeout(stop, 2500);
    const signals = ["wheel", "touchstart", "keydown", "pointerdown"] as const;
    for (const name of signals) window.addEventListener(name, stop, { once: true, passive: true });

    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      stop();
      for (const name of signals) window.removeEventListener(name, stop);
    };
  }, [hash, key]);
}
