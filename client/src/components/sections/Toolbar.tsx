import { AnimatePresence } from "framer-motion";
import type { ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";
import { AppliedChip, ClearChip } from "@/components/ui/Chips";
import { ToolbarSelect } from "@/components/ui/Form";

/* -------------------------------------------------------------------------- */
/* Search field                                                               */
/* -------------------------------------------------------------------------- */

export function ToolbarSearch({
  id,
  label,
  placeholder,
  value,
  onChange,
}: {
  id: string;
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="toolbar__search">
      <Icon name="search" />
      <label className="sr-only" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        type="search"
        placeholder={placeholder}
        autoComplete="off"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Toolbar shell                                                              */
/* -------------------------------------------------------------------------- */

export function Toolbar({ children }: { children: ReactNode }) {
  return (
    <div className="toolbar" role="search">
      {children}
    </div>
  );
}

export function ToolbarGroup({ children }: { children: ReactNode }) {
  return <div className="toolbar__group">{children}</div>;
}

/* -------------------------------------------------------------------------- */
/* View toggle                                                                */
/* -------------------------------------------------------------------------- */

export function ViewToggle({
  view,
  onChange,
}: {
  view: "grid" | "list";
  onChange: (view: "grid" | "list") => void;
}) {
  return (
    <div className="view-toggle" role="group" aria-label="View mode">
      <button
        type="button"
        className={view === "grid" ? "is-active" : ""}
        aria-label="Grid view"
        aria-pressed={view === "grid"}
        onClick={() => onChange("grid")}
      >
        <Icon name="grid" />
      </button>
      <button
        type="button"
        className={view === "list" ? "is-active" : ""}
        aria-label="List view"
        aria-pressed={view === "list"}
        onClick={() => onChange("list")}
      >
        <Icon name="list" />
      </button>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Applied filter chips                                                       */
/* -------------------------------------------------------------------------- */

export interface AppliedFilter {
  key: string;
  label: string;
  value: string;
  onRemove: () => void;
}

export function AppliedFilters({
  filters,
  onClearAll,
}: {
  filters: AppliedFilter[];
  onClearAll: () => void;
}) {
  return (
    <div className="chip-row" data-testid="applied-filters">
      <AnimatePresence mode="popLayout">
        {filters.map((filter) => (
          <AppliedChip
            key={filter.key}
            label={filter.label}
            value={filter.value}
            onRemove={filter.onRemove}
          />
        ))}
        {filters.length ? <ClearChip key="clear" onClick={onClearAll} /> : null}
      </AnimatePresence>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Filter group inside the drawer                                             */
/* -------------------------------------------------------------------------- */

export function FilterGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="filter-group">
      <div className="filter-group__title">{title}</div>
      <div className="filter-options" style={{ flexDirection: "column" }}>
        {children}
      </div>
    </div>
  );
}

export function RangeGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="filter-group">
      <div className="filter-group__title">{title}</div>
      <div className="range-field">{children}</div>
    </div>
  );
}

export { ToolbarSelect };
