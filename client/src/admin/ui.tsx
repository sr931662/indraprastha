import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useEffect, type ReactNode } from "react";

import { iconPaths } from "@/components/ui/iconPaths";
import { useToastStore } from "@/store/toasts";

/**
 * Shared console primitives. Small on purpose: each is used across screens,
 * and anything screen-specific lives with its screen.
 */

/* ------------------------------------------------------------------ icons */
// Glyphs the site's registry has no use for. Same 24px stroke grammar.
const EXTRA = {
  menu: '<path d="M4 7h16M4 12h16M4 17h10"/>',
  logout: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l4-4-4-4M14 12H4"/>',
  kanban:
    '<rect x="4" y="4" width="4.5" height="16" rx="1.2"/><rect x="9.75" y="4" width="4.5" height="11" rx="1.2"/><rect x="15.5" y="4" width="4.5" height="7" rx="1.2"/>',
  dashboard:
    '<rect x="4" y="4" width="7" height="9" rx="1.5"/><rect x="13" y="4" width="7" height="5" rx="1.5"/><rect x="13" y="11" width="7" height="9" rx="1.5"/><rect x="4" y="15" width="7" height="5" rx="1.5"/>',
  image:
    '<rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="m20.5 16-5-5-8.5 8"/>',
  drag: '<circle cx="9" cy="6" r="1.2" fill="currentColor"/><circle cx="15" cy="6" r="1.2" fill="currentColor"/><circle cx="9" cy="12" r="1.2" fill="currentColor"/><circle cx="15" cy="12" r="1.2" fill="currentColor"/><circle cx="9" cy="18" r="1.2" fill="currentColor"/><circle cx="15" cy="18" r="1.2" fill="currentColor"/>',
  trash: '<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 12.5h9l1-12.5"/>',
  save: '<path d="M5 4h11l3 3v13H5Z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>',
  flame:
    '<path d="M12 21c4 0 6.5-2.6 6.5-6.2 0-3.4-2.3-5.3-3.8-7.8-.6 2-1.6 3-2.7 3.4.3-2.9-1-5.5-3.2-7.4.2 3.3-3.3 5.6-3.3 10.4C5.5 17.6 8 21 12 21Z"/>',
} as const;

export type AdminIconName = keyof typeof iconPaths | keyof typeof EXTRA;

export function AIcon({
  name,
  size,
  className,
}: {
  name: AdminIconName;
  size?: number;
  className?: string;
}) {
  const paths =
    (EXTRA as Record<string, string>)[name] ?? (iconPaths as Record<string, string>)[name] ?? "";
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      width={size}
      height={size}
      className={className}
      aria-hidden="true"
      focusable="false"
      // Paths come from the two static registries above, never from data.
      dangerouslySetInnerHTML={{ __html: paths }}
    />
  );
}

/* ----------------------------------------------------------------- states */
export const STATE_LABEL: Record<string, string> = {
  draft: "Draft",
  in_review: "In review",
  scheduled: "Scheduled",
  published: "Published",
  archived: "Archived",
};

export function StateBadge({ state }: { state: string }) {
  return (
    <span className="adm-state" data-state={state}>
      {STATE_LABEL[state] ?? state}
    </span>
  );
}

const AUTH: Record<string, { label: string; tone: string }> = {
  none: { label: "Client: not asked", tone: "slate" },
  requested: { label: "Client: awaiting", tone: "warn" },
  granted: { label: "Client: approved", tone: "ok" },
  declined: { label: "Client: declined", tone: "danger" },
};

/** Client authorization — deliberately a different badge from publish state. */
export function ApprovalBadge({ value, onImage }: { value: unknown; onImage?: boolean }) {
  const entry = AUTH[String(value ?? "none")] ?? AUTH.none!;
  return (
    <span className={`adm-badge${onImage ? " adm-badge--onimage" : ""}`} data-tone={entry.tone}>
      {entry.label}
    </span>
  );
}

/* --------------------------------------------------------------- feedback */
export function Skeleton({
  height = 16,
  width = "100%",
  radius,
}: {
  height?: number | string;
  width?: number | string;
  radius?: number;
}) {
  return (
    <span className="adm-skel" style={{ display: "block", height, width, borderRadius: radius }} />
  );
}

const EMPTY_ART = `${import.meta.env.BASE_URL}maquette/district-land.webp`;

/** Empty states show the model's empty plots: a site with nothing on it yet. */
export function EmptyState({
  title,
  text,
  action,
}: {
  title: string;
  text?: string;
  action?: ReactNode;
}) {
  return (
    <div className="adm-emptystate">
      <img className="adm-emptystate__art" src={EMPTY_ART} alt="" loading="lazy" />
      <p className="adm-emptystate__title">{title}</p>
      {text ? <p className="adm-emptystate__text">{text}</p> : null}
      {action}
    </div>
  );
}

export function ProgressRing({
  value,
  size = 44,
  stroke = 4,
  label,
}: {
  value: number;
  size?: number;
  stroke?: number;
  label?: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, value));
  const tone = clamped >= 85 ? "high" : clamped < 50 ? "low" : "mid";
  return (
    <span
      className="adm-ring"
      data-tone={tone}
      role="img"
      aria-label={label ?? `${clamped}% complete`}
    >
      <svg width={size} height={size}>
        <circle
          className="adm-ring__track"
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
        />
        <circle
          className="adm-ring__value"
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeDasharray={c}
          strokeDashoffset={c * (1 - clamped / 100)}
        />
      </svg>
      <span className="adm-ring__label">{clamped}</span>
    </span>
  );
}

/* -------------------------------------------------------------- segmented */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
  id,
}: {
  value: T;
  options: { value: T; label: string; icon?: AdminIconName }[];
  onChange: (value: T) => void;
  label: string;
  id: string;
}) {
  return (
    <div className="adm-seg" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          title={option.label}
        >
          {value === option.value ? (
            <motion.span
              layoutId={`seg-${id}`}
              className="adm-seg__thumb"
              transition={{ type: "spring", stiffness: 520, damping: 40 }}
            />
          ) : null}
          {option.icon ? <AIcon name={option.icon} /> : null}
          <span>{option.label}</span>
        </button>
      ))}
    </div>
  );
}

/* ----------------------------------------------------------------- toasts */
export const notify = {
  success: (title: string, message?: string) =>
    useToastStore.getState().push({ title, message, icon: "check-circle" }),
  error: (title: string, message?: string) =>
    useToastStore.getState().push({ title, message, icon: "alert", duration: 7000 }),
};

function ToastItem({
  id,
  title,
  message,
  icon,
  duration,
}: {
  id: string;
  title: string;
  message?: string;
  icon?: string;
  duration: number;
}) {
  const dismiss = useToastStore((s) => s.dismiss);
  useEffect(() => {
    const timer = window.setTimeout(() => dismiss(id), duration);
    return () => window.clearTimeout(timer);
  }, [id, duration, dismiss]);
  return (
    <div className="adm-toast" data-kind={icon === "alert" ? "error" : "ok"} role="status">
      <span className="adm-toast__icon">
        <AIcon name={(icon as AdminIconName) ?? "check"} />
      </span>
      <div>
        <p className="adm-toast__title">{title}</p>
        {message ? <p className="adm-toast__msg">{message}</p> : null}
      </div>
      <button type="button" onClick={() => dismiss(id)} aria-label="Dismiss">
        <AIcon name="close" />
      </button>
    </div>
  );
}

export function AdminToaster() {
  const toasts = useToastStore((s) => s.toasts);
  const reduced = useReducedMotion();
  return (
    <div className="adm-toasts" aria-live="polite">
      <AnimatePresence initial={false}>
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            layout={!reduced}
            initial={reduced ? false : { opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, x: 40 }}
            transition={{ type: "spring", stiffness: 420, damping: 34 }}
          >
            <ToastItem {...toast} />
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

/* ------------------------------------------------------------------ dates */
/** SQLite returns times without an offset. They are UTC, and must be read as it. */
export const asDate = (iso: string) => new Date(/(Z|[+-]\d\d:?\d\d)$/.test(iso) ? iso : `${iso}Z`);

export function relativeTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const seconds = Math.round((asDate(iso).getTime() - Date.now()) / 1000);
  const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ["year", 31_536_000],
    ["month", 2_592_000],
    ["week", 604_800],
    ["day", 86_400],
    ["hour", 3_600],
    ["minute", 60],
  ];
  for (const [unit, size] of units) {
    if (Math.abs(seconds) >= size) return rtf.format(Math.round(seconds / size), unit);
  }
  return "just now";
}
