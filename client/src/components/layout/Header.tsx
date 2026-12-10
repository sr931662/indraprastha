import { useEffect, useId, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { LogoMark } from "../../brand/Logo";
import { Arrow } from "@/components/site/Arrow";
import { NAV, type NavItem } from "./nav";

/**
 * One item of the desktop bar. The label is always a link; the list beneath it
 * opens on hover, or from its own button for keyboard and touch. Nothing in a
 * list is reachable only from here: each parent page links to all of it.
 */
function Item({ item }: { item: NavItem }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const root = useRef<HTMLLIElement>(null);
  const location = useLocation();

  useEffect(() => setOpen(false), [location.pathname, location.hash, location.search]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      root.current?.querySelector("button")?.focus();
    };
    const onDown = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  if (!item.children) {
    return (
      <li>
        <NavLink to={item.to} className="iea-nav__link">
          {item.label}
        </NavLink>
      </li>
    );
  }

  return (
    <li
      ref={root}
      className="iea-nav__group"
      onPointerEnter={(event) => event.pointerType === "mouse" && setOpen(true)}
      onPointerLeave={(event) => event.pointerType === "mouse" && setOpen(false)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <NavLink to={item.to} className="iea-nav__link">
        {item.label}
      </NavLink>
      <button
        type="button"
        className="iea-nav__more"
        aria-expanded={open}
        aria-controls={id}
        aria-label={`${item.label}: show pages`}
        onClick={() => setOpen((value) => !value)}
      >
        <svg width="10" height="6" viewBox="0 0 10 6" aria-hidden="true">
          <path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.3" />
        </svg>
      </button>
      <ul id={id} className="iea-nav__list" hidden={!open}>
        {item.children.map((child) => (
          <li key={child.to}>
            <Link to={child.to}>{child.label}</Link>
          </li>
        ))}
      </ul>
    </li>
  );
}

export function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const drawer = useRef<HTMLDivElement>(null);
  const burger = useRef<HTMLButtonElement>(null);

  // Any navigation closes the menu.
  useEffect(() => setMenuOpen(false), [location.pathname, location.hash, location.search]);

  // While it is open: the page behind stays put, Escape closes, Tab stays in.
  useEffect(() => {
    if (!menuOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        burger.current?.focus();
      }
      if (event.key !== "Tab" || !drawer.current) return;
      const stops = [
        burger.current!,
        ...drawer.current.querySelectorAll<HTMLElement>("a, button, summary"),
      ].filter((node) => node.offsetParent !== null);
      const at = stops.indexOf(document.activeElement as HTMLElement);
      const next = event.shiftKey ? at - 1 : at + 1;
      if (at === -1 || next < 0 || next >= stops.length) {
        event.preventDefault();
        stops[event.shiftKey ? stops.length - 1 : 0]?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  return (
    <header className="iea-nav">
      <nav className="iea-nav__bar" aria-label="Primary">
        <Link
          to="/"
          className="iea-nav__brand"
          aria-label="Indraprastha Engineers & Architects, home"
        >
          <LogoMark height={40} />
          <span className="iea-nav__wordmark">
            <span className="iea-nav__name">Indraprastha</span>
            <span className="iea-mono iea-nav__disc">Engineers &amp; Architects</span>
          </span>
        </Link>

        <ul className="iea-nav__links">
          {NAV.map((item) => (
            <Item key={item.to} item={item} />
          ))}
        </ul>

        <div className="iea-nav__cta-wrap">
          <Link to="/contact" className="iea-nav__cta">
            <span>Discuss a project</span>
            <Arrow />
          </Link>
        </div>

        <button
          ref={burger}
          type="button"
          className="iea-nav__burger"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span className="iea-nav__burgerbox" aria-hidden="true">
            <span data-open={menuOpen} />
            <span data-open={menuOpen} />
          </span>
        </button>
      </nav>

      <div className="ruler" aria-hidden="true" />

      {menuOpen ? (
        <div
          ref={drawer}
          className="iea-nav__drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
        >
          <ul className="iea-nav__drawerlinks">
            {[{ label: "Home", to: "/" } as NavItem, ...NAV].map((item) => (
              <li key={item.to}>
                {item.children ? (
                  <details>
                    <summary className="iea-display">{item.label}</summary>
                    <ul>
                      <li>
                        <Link to={item.to}>Overview</Link>
                      </li>
                      {item.children.map((child) => (
                        <li key={child.to}>
                          <Link to={child.to}>{child.label}</Link>
                        </li>
                      ))}
                    </ul>
                  </details>
                ) : (
                  <Link to={item.to} className="iea-display iea-nav__drawerlink">
                    {item.label}
                  </Link>
                )}
              </li>
            ))}
          </ul>
          <Link to="/contact" className="action action--solid">
            Discuss a project <Arrow />
          </Link>
        </div>
      ) : null}
    </header>
  );
}
