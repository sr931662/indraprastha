import "@testing-library/jest-dom/vitest";

// Everything below patches gaps in jsdom. Tests that declare
// `@vitest-environment node` — the live API integration test does — share this
// setup file but have no DOM at all, so bail out rather than throw on `window`.
if (typeof window !== "undefined") {
  // jsdom has no matchMedia; components read it via useMediaQuery and Motion.
  if (!window.matchMedia) {
    window.matchMedia = ((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    })) as unknown as typeof window.matchMedia;
  }

  // Motion's whileInView and CountUp both rely on IntersectionObserver.
  if (!("IntersectionObserver" in window)) {
    function MockIntersectionObserver(this: unknown, cb: IntersectionObserverCallback) {
      return {
        root: null,
        rootMargin: "",
        thresholds: [],
        observe(target: Element) {
          cb(
            [{ isIntersecting: true, target, intersectionRatio: 1 } as IntersectionObserverEntry],
            this as unknown as IntersectionObserver,
          );
        },
        unobserve() {},
        disconnect() {},
        takeRecords: () => [],
      };
    }

    Object.defineProperty(window, "IntersectionObserver", {
      writable: true,
      configurable: true,
      value: MockIntersectionObserver,
    });
  }

  if (!Element.prototype.setPointerCapture) {
    Element.prototype.setPointerCapture = () => {};
    Element.prototype.releasePointerCapture = () => {};
  }

  // jsdom ships scrollTo as a stub that throws "Not implemented", so it has to be
  // replaced outright rather than only defined when missing.
  Object.defineProperty(window, "scrollTo", { writable: true, value: () => {} });
  Object.defineProperty(window, "scrollBy", { writable: true, value: () => {} });
  Object.defineProperty(Element.prototype, "scrollIntoView", {
    writable: true,
    value: () => {},
  });
}
