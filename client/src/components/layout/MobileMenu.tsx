import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { Icon } from "@/components/ui/Icon";
import { NAV } from "./nav";
import { CONTACT } from "@/lib/constants";
import { collapseVariants, EASE_OUT, mobileMenuVariants } from "@/motion/variants";

interface MobileMenuProps {
  open: boolean;
  onClose: () => void;
}

/**
 * A purpose-built mobile panel, not a collapsed desktop nav: full-bleed,
 * large touch targets, its own search entry and contact block.
 */
export function MobileMenu({ open, onClose }: MobileMenuProps) {
  const [expanded, setExpanded] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    document.body.classList.add("no-scroll");

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);

    return () => {
      document.body.classList.remove("no-scroll");
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          id="mobile-menu"
          className="mobile-menu is-open"
          style={{ visibility: "visible" }}
          variants={mobileMenuVariants}
          initial="hidden"
          animate="visible"
          exit="exit"
        >
          <div className="mobile-menu__inner">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.12, duration: 0.4, ease: EASE_OUT }}
            >
              <Link to="/search" className="mobile-menu__search" onClick={onClose}>
                <Icon name="search" />
                Search projects, plans, journal
              </Link>
            </motion.div>

            <nav className="mobile-nav" aria-label="Mobile">
              {NAV.map((item, index) => {
                const isExpanded = expanded === item.label;

                return (
                  <motion.div
                    key={item.label}
                    className={`mobile-nav__row${isExpanded ? " is-open" : ""}`}
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.08 + index * 0.05, duration: 0.42, ease: EASE_OUT }}
                  >
                    {item.children ? (
                      <>
                        <button
                          type="button"
                          className="mobile-nav__link"
                          aria-expanded={isExpanded}
                          onClick={() => setExpanded(isExpanded ? null : item.label)}
                          style={{ opacity: 1, transform: "none" }}
                        >
                          {item.label}
                          <Icon name="chevron-down" />
                        </button>

                        <AnimatePresence initial={false}>
                          {isExpanded ? (
                            <motion.div
                              className="mobile-nav__sub"
                              style={{ maxHeight: "none", overflow: "hidden" }}
                              variants={collapseVariants}
                              initial="collapsed"
                              animate="expanded"
                              exit="collapsed"
                            >
                              {item.children.map((child) => (
                                <Link key={child.to} to={child.to} onClick={onClose}>
                                  {child.label}
                                </Link>
                              ))}
                            </motion.div>
                          ) : null}
                        </AnimatePresence>
                      </>
                    ) : (
                      <NavLink
                        to={item.to}
                        end={item.to === "/"}
                        onClick={onClose}
                        className={({ isActive }) => `mobile-nav__link${isActive ? " is-active" : ""}`}
                        style={{ opacity: 1, transform: "none" }}
                      >
                        {item.label}
                        <Icon name="arrow-up-right" />
                      </NavLink>
                    )}
                  </motion.div>
                );
              })}
            </nav>

            <motion.div
              className="mobile-menu__footer"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.42, duration: 0.4 }}
            >
              <Link to="/contact" className="btn btn--primary btn--block" onClick={onClose}>
                Discuss Your Project
                <Icon name="arrow-right" />
              </Link>
              <div className="mobile-menu__contact">
                <a href={CONTACT.phoneHref}>{CONTACT.phone}</a>
                <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>
                <span>Sector 44 Business Centre, Gurugram</span>
              </div>
            </motion.div>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
