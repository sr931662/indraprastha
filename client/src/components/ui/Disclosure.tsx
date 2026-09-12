import { AnimatePresence, motion } from "framer-motion";
import { useId, useState, type ReactNode } from "react";
import { collapseVariants, EASE } from "@/motion/variants";

/* -------------------------------------------------------------------------- */
/* Accordion                                                                  */
/* -------------------------------------------------------------------------- */

export interface AccordionItem {
  q: string;
  a: string;
}

/**
 * Height animates to `auto` via Motion, so panels of any length open smoothly
 * without measuring scrollHeight by hand.
 */
export function Accordion({
  items,
  defaultOpen = 0,
  allowMultiple = false,
}: {
  items: AccordionItem[];
  defaultOpen?: number | null;
  allowMultiple?: boolean;
}) {
  const [open, setOpen] = useState<number[]>(defaultOpen === null ? [] : [defaultOpen]);
  const baseId = useId();

  const toggle = (index: number) => {
    setOpen((current) => {
      const isOpen = current.includes(index);
      if (allowMultiple) {
        return isOpen ? current.filter((i) => i !== index) : [...current, index];
      }
      return isOpen ? [] : [index];
    });
  };

  return (
    <div className="accordion">
      {items.map((item, index) => {
        const isOpen = open.includes(index);
        const panelId = `${baseId}-panel-${index}`;
        const buttonId = `${baseId}-button-${index}`;

        return (
          <div key={item.q} className={`accordion__item${isOpen ? " is-open" : ""}`}>
            <button
              id={buttonId}
              type="button"
              className="accordion__trigger"
              aria-expanded={isOpen}
              aria-controls={panelId}
              onClick={() => toggle(index)}
            >
              {item.q}
              <span className="accordion__icon" aria-hidden="true" />
            </button>

            <AnimatePresence initial={false}>
              {isOpen ? (
                <motion.div
                  id={panelId}
                  role="region"
                  aria-labelledby={buttonId}
                  className="accordion__panel"
                  style={{ maxHeight: "none", overflow: "hidden" }}
                  variants={collapseVariants}
                  initial="collapsed"
                  animate="expanded"
                  exit="collapsed"
                >
                  <div className="accordion__panel-inner">{item.a}</div>
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Tabs                                                                       */
/* -------------------------------------------------------------------------- */

export interface TabDef {
  id: string;
  label: string;
  content: ReactNode;
}

/**
 * The active pill is a shared layoutId, so switching tabs slides the indicator
 * rather than cutting between two states.
 */
export function Tabs({
  tabs,
  label,
  className,
}: {
  tabs: TabDef[];
  label: string;
  className?: string;
}) {
  const [active, setActive] = useState(tabs[0]?.id ?? "");
  const baseId = useId();
  const current = tabs.find((t) => t.id === active) ?? tabs[0];

  return (
    <div className={className}>
      <div className="tabs" role="tablist" aria-label={label}>
        {tabs.map((tab) => {
          const selected = tab.id === active;
          return (
            <button
              key={tab.id}
              id={`${baseId}-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`${baseId}-panel-${tab.id}`}
              className={`tab${selected ? " is-active" : ""}`}
              onClick={() => setActive(tab.id)}
              style={{ position: "relative" }}
            >
              {selected ? (
                <motion.span
                  layoutId={`${baseId}-tab-pill`}
                  style={{
                    position: "absolute",
                    inset: 0,
                    borderRadius: "var(--radius-pill)",
                    background: "var(--surface)",
                    boxShadow: "var(--shadow-xs)",
                    zIndex: -1,
                  }}
                  transition={{ type: "spring", stiffness: 380, damping: 34 }}
                />
              ) : null}
              {tab.label}
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        {current ? (
          <motion.div
            key={current.id}
            id={`${baseId}-panel-${current.id}`}
            role="tabpanel"
            aria-labelledby={`${baseId}-tab-${current.id}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.24, ease: EASE }}
          >
            {current.content}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
