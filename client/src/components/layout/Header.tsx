import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { Icon } from "@/components/ui/Icon";
import { ButtonLink } from "@/components/ui/Button";
import { NAV } from "./nav";
import { Brand } from "./Brand";
import { MobileMenu } from "./MobileMenu";
import { useScrolled } from "@/hooks";
import { dropdownVariants } from "@/motion/variants";

export function Header() {
  const stuck = useScrolled(18);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLLIElement>(null);
  const closeTimer = useRef<number | undefined>(undefined);
  const location = useLocation();

  // Any navigation closes both menus.
  useEffect(() => {
    setDropdownOpen(false);
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    document.body.classList.toggle("menu-open", menuOpen);
    return () => document.body.classList.remove("menu-open");
  }, [menuOpen]);

  useEffect(() => {
    if (!dropdownOpen) return;

    const onPointerDown = (event: PointerEvent) => {
      if (!dropdownRef.current?.contains(event.target as Node)) setDropdownOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDropdownOpen(false);
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [dropdownOpen]);

  // Small grace period so the pointer can cross the gap to the panel.
  const openNow = () => {
    window.clearTimeout(closeTimer.current);
    setDropdownOpen(true);
  };
  const closeSoon = () => {
    window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setDropdownOpen(false), 140);
  };

  return (
    <>
      <motion.header
        className={`site-header${stuck ? " is-stuck" : ""}`}
        initial={{ y: -24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      >
        <div className="container container--wide">
          <div className="site-header__inner">
            <Brand />

            <nav className="nav" aria-label="Primary">
              <ul style={{ display: "contents", listStyle: "none", margin: 0, padding: 0 }}>
                {NAV.map((item) =>
                  item.children ? (
                    <li
                      key={item.label}
                      className={`nav__item${dropdownOpen ? " is-open" : ""}`}
                      ref={dropdownRef}
                      onMouseEnter={openNow}
                      onMouseLeave={closeSoon}
                    >
                      <button
                        type="button"
                        className={`nav__link${location.pathname.startsWith("/projects") || location.pathname.startsWith("/turnkey") || location.pathname.startsWith("/floor-plans") ? " is-active" : ""}`}
                        aria-expanded={dropdownOpen}
                        aria-haspopup="true"
                        onClick={() => setDropdownOpen((v) => !v)}
                      >
                        {item.label}
                        <Icon name="chevron-down" />
                      </button>

                      <AnimatePresence>
                        {dropdownOpen ? (
                          <motion.div
                            className="dropdown"
                            role="menu"
                            style={{ opacity: 1, visibility: "visible", pointerEvents: "auto" }}
                            variants={dropdownVariants}
                            initial="hidden"
                            animate="visible"
                            exit="exit"
                          >
                            {item.children.map((child) => (
                              <Link key={child.to} to={child.to} className="dropdown__link" role="menuitem">
                                <span className="dropdown__icon">
                                  <Icon name={child.icon} />
                                </span>
                                <span>
                                  <span className="dropdown__title">{child.label}</span>
                                  <span className="dropdown__desc">{child.desc}</span>
                                </span>
                              </Link>
                            ))}
                          </motion.div>
                        ) : null}
                      </AnimatePresence>
                    </li>
                  ) : (
                    <li key={item.label} className="nav__item">
                      <NavLink
                        to={item.to}
                        end={item.to === "/"}
                        className={({ isActive }) => `nav__link${isActive ? " is-active" : ""}`}
                      >
                        {item.label}
                      </NavLink>
                    </li>
                  ),
                )}
              </ul>
            </nav>

            <div className="header__actions">
              <Link to="/search" className="header__search" aria-label="Search the site">
                <Icon name="search" />
              </Link>

              <ButtonLink
                to="/contact"
                variant="primary"
                size="sm"
                icon="arrow-right"
                className="btn--nav-cta"
              >
                Discuss Your Project
              </ButtonLink>

              <button
                className="burger"
                type="button"
                aria-label={menuOpen ? "Close menu" : "Open menu"}
                aria-expanded={menuOpen}
                aria-controls="mobile-menu"
                onClick={() => setMenuOpen((v) => !v)}
              >
                <span />
                <span />
                <span />
              </button>
            </div>
          </div>
        </div>
      </motion.header>

      <MobileMenu open={menuOpen} onClose={() => setMenuOpen(false)} />
    </>
  );
}
